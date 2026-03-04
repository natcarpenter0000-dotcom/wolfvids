import os
import sys
import json
import subprocess
from flask import Flask, render_template, request, jsonify
import yt_dlp
import threading
import uuid
import time
import re
import webview
import tkinter as tk
from tkinter import filedialog
try:
    import urllib.request
except:
    pass

# Version de la app
APP_VERSION = '1.0.0'

# Carpeta de descarga por defecto
default_download_folder = os.path.join(os.path.expanduser('~'), 'Downloads')

# Ruta del archivo de configuracion
settings_dir = os.path.join(os.path.expanduser('~'), '.wolfvids')
settings_file = os.path.join(settings_dir, 'settings.json')

def load_settings():
    """Carga la configuracion guardada"""
    defaults = {
        'download_folder': default_download_folder,
        'output_format': 'mp4',
        'notifications': True,
        'language': 'es'
    }
    try:
        if os.path.exists(settings_file):
            with open(settings_file, 'r', encoding='utf-8') as f:
                saved = json.load(f)
                defaults.update(saved)
    except:
        pass
    return defaults

def save_settings_to_file(settings):
    """Guarda la configuracion en disco"""
    try:
        if not os.path.exists(settings_dir):
            os.makedirs(settings_dir)
        with open(settings_file, 'w', encoding='utf-8') as f:
            json.dump(settings, f, indent=2, ensure_ascii=False)
        return True
    except:
        return False

# Configuración especial para que Flask encuentre templates despues de compilar a .exe
if getattr(sys, 'frozen', False):
    template_folder = os.path.join(sys._MEIPASS, 'templates')
    static_folder = os.path.join(sys._MEIPASS, 'static')
    app = Flask(__name__, template_folder=template_folder, static_folder=static_folder)
else:
    app = Flask(__name__)

# Almacenar el progreso de las descargas en memoria
download_tasks = {}

def sanitize_filename(name):
    return re.sub(r'[\\/*?:"<>|]', "", name)

# Resoluciones estándar de YouTube
STANDARD_HEIGHTS = [2160, 1440, 1080, 720, 480, 360, 240, 144]

def round_to_standard(height):
    """Redondea una resolución al estándar más cercano"""
    closest = min(STANDARD_HEIGHTS, key=lambda s: abs(s - height))
    return closest

def get_video_info(url):
    ydl_opts = {
        'quiet': True,
        'no_warnings': True,
        'skip_download': True,
    }
    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url, download=False)
        formats = info.get('formats', [])
        
        video_qualities = set()
        filtered_formats = []
        for f in formats:
            if f.get('vcodec') != 'none' and f.get('height'):
                raw_height = f.get('height')
                height = round_to_standard(raw_height)
                if height not in video_qualities and height >= 144:
                    video_qualities.add(height)
                    filtered_formats.append({
                        'height': height,
                        'format_id': f.get('format_id'),
                        'ext': 'mp4',
                        'resolution': f"{height}p",
                        'fps': f.get('fps', '')
                    })
        
        filtered_formats.sort(key=lambda x: x['height'], reverse=True)
        
        return {
            'title': info.get('title'),
            'thumbnail': info.get('thumbnail'),
            'duration': info.get('duration'),
            'formats': filtered_formats
        }

def start_download_thread(task_id, url, target_height, custom_folder=None):
    download_folder = custom_folder if custom_folder else default_download_folder
    if not os.path.exists(download_folder):
        os.makedirs(download_folder)
    
    # Guardar la ruta en el task para mostrarlo en el frontend
    download_tasks[task_id]['folder'] = download_folder

    def progress_hook(d):
        if d['status'] == 'downloading':
            try:
                percent_str = d.get('_percent_str', '0.0%').strip()
                # Eliminar colores ANSI que añade yt-dlp a veces
                percent_str = re.sub(r'\x1b\[[0-9;]*m', '', percent_str)
                percent = float(percent_str.replace('%', ''))
                
                speed_str = d.get('_speed_str', '0MiB/s').strip()
                speed_str = re.sub(r'\x1b\[[0-9;]*m', '', speed_str)
                
                eta_str = d.get('_eta_str', '00:00')
                eta_str = re.sub(r'\x1b\[[0-9;]*m', '', eta_str)
                
                download_tasks[task_id]['progress'] = percent
                download_tasks[task_id]['speed'] = speed_str
                download_tasks[task_id]['eta'] = eta_str
            except Exception as e:
                pass
        elif d['status'] == 'finished':
            download_tasks[task_id]['progress'] = 100.0
            download_tasks[task_id]['status'] = 'completed'

    # Queremos descargar el video seleccionado y el mejor audio y hacer merge
    # format: bestvideo[height<=?HEIGHT]+bestaudio/best
    format_str = f"bestvideo[height<={target_height}]+bestaudio/best[height<={target_height}]"
    
    ydl_opts = {
        'format': format_str,
        'outtmpl': os.path.join(download_folder, '%(title)s.%(ext)s'),
        'progress_hooks': [progress_hook],
        'quiet': True,
        'no_warnings': True,
        'merge_output_format': 'mp4'
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            ydl.download([url])
    except Exception as e:
        download_tasks[task_id]['status'] = 'error'
        download_tasks[task_id]['error'] = str(e)


@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/info', methods=['POST'])
def info():
    data = request.json
    url = data.get('url')
    if not url:
        return jsonify({'error': 'No URL provided'}), 400
    
    try:
        video_info = get_video_info(url)
        return jsonify(video_info)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/download', methods=['POST'])
def download():
    data = request.json
    url = data.get('url')
    height = data.get('height')
    folder = data.get('folder')
    
    if not url or not height:
        return jsonify({'error': 'Missing parameters'}), 400
        
    task_id = str(uuid.uuid4())
    download_tasks[task_id] = {
        'status': 'downloading',
        'progress': 0.0,
        'speed': '0MiB/s',
        'eta': '00:00'
    }
    
    thread = threading.Thread(target=start_download_thread, args=(task_id, url, height, folder))
    thread.daemon = True
    thread.start()
    
    return jsonify({'task_id': task_id})

@app.route('/api/status/<task_id>', methods=['GET'])
def status(task_id):
    task = download_tasks.get(task_id)
    if not task:
        return jsonify({'error': 'Task not found'}), 404
        
    return jsonify(task)

@app.route('/api/pick-folder', methods=['POST'])
def pick_folder():
    """Abre un dialogo nativo para elegir carpeta de descarga"""
    try:
        root = tk.Tk()
        root.withdraw()
        root.attributes('-topmost', True)
        folder = filedialog.askdirectory(title='Elegir carpeta de descarga')
        root.destroy()
        if folder:
            return jsonify({'folder': folder})
        else:
            return jsonify({'folder': ''})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/app-info', methods=['GET'])
def app_info():
    """Retorna info de la app y yt-dlp"""
    try:
        ytdlp_version = yt_dlp.version.__version__
    except:
        ytdlp_version = 'desconocida'
    return jsonify({
        'app_version': APP_VERSION,
        'ytdlp_version': ytdlp_version
    })

@app.route('/api/settings', methods=['GET'])
def get_settings():
    return jsonify(load_settings())

@app.route('/api/settings', methods=['POST'])
def update_settings():
    data = request.json
    current = load_settings()
    current.update(data)
    if save_settings_to_file(current):
        return jsonify({'success': True})
    return jsonify({'error': 'No se pudo guardar'}), 500

@app.route('/api/update-ytdlp', methods=['POST'])
def update_ytdlp():
    """Actualiza yt-dlp a la ultima version"""
    try:
        result = subprocess.run(
            [sys.executable, '-m', 'pip', 'install', '--upgrade', 'yt-dlp'],
            capture_output=True, text=True, timeout=120
        )
        if result.returncode == 0:
            return jsonify({'success': True, 'output': result.stdout})
        else:
            return jsonify({'error': result.stderr}), 500
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/check-app-update', methods=['GET'])
def check_app_update():
    """Verifica si hay una nueva version de la app en GitHub"""
    try:
        # Aqui pon tu repo de GitHub cuando lo crees
        # url = 'https://api.github.com/repos/TU_USUARIO/wolfvids/releases/latest'
        # Por ahora retorna que esta actualizada
        return jsonify({
            'current': APP_VERSION,
            'latest': APP_VERSION,
            'update_available': False,
            'download_url': ''
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    window = webview.create_window('VidsDownloader Pro', app, width=1000, height=850, resizable=True, background_color='#121212')
    webview.start()
