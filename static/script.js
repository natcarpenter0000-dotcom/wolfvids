document.addEventListener('DOMContentLoaded', () => {
    // Topbar Controls
    const pasteBtn = document.getElementById('pasteBtn');
    const headerPasteBtn = document.getElementById('headerPasteBtn');
    const urlInput = document.getElementById('urlInput');
    const searchBtn = document.getElementById('searchBtn');

    // States
    const emptyState = document.getElementById('emptyState');
    const loadingState = document.getElementById('loadingState');
    const videoResult = document.getElementById('videoResult');
    const downloadProgress = document.getElementById('downloadProgress');
    const settingsPanel = document.getElementById('settingsPanel');

    // Video Result Elements
    const videoThumbnail = document.getElementById('videoThumbnail');
    const videoTitle = document.getElementById('videoTitle');
    const videoDuration = document.getElementById('videoDuration');
    const qualityOptions = document.getElementById('qualityOptions');

    // Actions
    const cancelBtn = document.getElementById('cancelBtn');
    const downloadBtn = document.getElementById('downloadBtn');

    // Progress Elements
    const progressTitle = document.getElementById('progressTitle');
    const progressBar = document.getElementById('progressBar');
    const progressPercentage = document.getElementById('progressPercentage');
    const progressSpeed = document.getElementById('progressSpeed');
    const progressEta = document.getElementById('progressEta');
    const successMessage = document.getElementById('successMessage');
    const newDownloadBtn = document.getElementById('newDownloadBtn');

    let currentUrl = '';
    let selectedHeight = null;
    let pollInterval = null;
    let customFolder = null;
    let notificationsEnabled = true;
    let outputFormat = 'mp4';

    // Folder Picker
    const pickFolderBtn = document.getElementById('pickFolderBtn');
    const folderPathSpan = document.getElementById('folderPath');

    if (pickFolderBtn) {
        pickFolderBtn.addEventListener('click', async () => {
            try {
                const res = await fetch('/api/pick-folder', { method: 'POST' });
                const data = await res.json();
                if (data.folder) {
                    customFolder = data.folder;
                    const shortPath = data.folder.length > 40 ? '...' + data.folder.slice(-40) : data.folder;
                    folderPathSpan.innerHTML = `<i class="fa-solid fa-folder"></i> ${shortPath}`;
                    showToast('Carpeta seleccionada: ' + shortPath, 'success', 3000);
                }
            } catch (err) {
                showToast('Error al elegir carpeta', 'error');
            }
        });
    }

    // ==========================================
    // TOAST NOTIFICATION SYSTEM
    // ==========================================
    function showToast(message, type = 'info', duration = 4000) {
        if (!notificationsEnabled && type !== 'error') return;
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;

        let icon = 'fa-circle-info';
        if (type === 'error') icon = 'fa-circle-xmark';
        if (type === 'success') icon = 'fa-circle-check';

        toast.innerHTML = `<i class="fa-solid ${icon}"></i><span>${message}</span>`;
        container.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('toast-out');
            setTimeout(() => toast.remove(), 350);
        }, duration);
    }

    // ==========================================
    // PARTICLES SYSTEM
    // ==========================================
    const canvas = document.getElementById('particlesCanvas');
    const ctx = canvas.getContext('2d');
    let particles = [];

    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    class Particle {
        constructor() {
            this.reset();
        }
        reset() {
            this.x = Math.random() * canvas.width;
            this.y = Math.random() * canvas.height;
            this.size = Math.random() * 2.5 + 0.5;
            this.speedX = (Math.random() - 0.5) * 0.4;
            this.speedY = (Math.random() - 0.5) * 0.4;
            this.opacity = Math.random() * 0.5 + 0.1;
            this.pulse = Math.random() * Math.PI * 2;
        }
        update() {
            this.x += this.speedX;
            this.y += this.speedY;
            this.pulse += 0.02;
            this.opacity = 0.15 + Math.sin(this.pulse) * 0.15;

            if (this.x < 0 || this.x > canvas.width || this.y < 0 || this.y > canvas.height) {
                this.reset();
            }
        }
        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 50, 50, ${this.opacity})`;
            ctx.shadowColor = 'rgba(255, 0, 0, 0.3)';
            ctx.shadowBlur = 8;
            ctx.fill();
            ctx.shadowBlur = 0;
        }
    }

    // Create particles
    for (let i = 0; i < 60; i++) {
        particles.push(new Particle());
    }

    function animateParticles() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach(p => {
            p.update();
            p.draw();
        });
        requestAnimationFrame(animateParticles);
    }
    animateParticles();

    // ==========================================
    // TIME FORMATTER
    // ==========================================
    function formatTime(sec) {
        if (!sec) return "00:00";
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = Math.floor(sec % 60);
        return h > 0 ?
            `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}` :
            `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }

    // Switch active state panel
    function switchState(showElement) {
        [emptyState, loadingState, videoResult, downloadProgress].forEach(el => {
            el.style.display = 'none';
        });
        if (showElement) {
            showElement.style.display = '';
            showElement.classList.remove('fade-in');
            void showElement.offsetWidth;
            showElement.classList.add('fade-in');
        }
    }

    // Read clipboard and init search
    async function handlePaste() {
        try {
            const text = await navigator.clipboard.readText();
            if (text && text.includes('http')) {
                urlInput.value = text;
                initSearch(text);
            } else {
                showToast("El portapapeles no contiene un enlace válido.", "error");
            }
        } catch (err) {
            console.warn('Clipboard read failed: ', err);
            if (urlInput.value) {
                initSearch(urlInput.value);
            } else {
                showToast("Pega el enlace manualmente con Ctrl+V", "info");
                urlInput.focus();
            }
        }
    }

    pasteBtn.addEventListener('click', handlePaste);
    if (headerPasteBtn) headerPasteBtn.addEventListener('click', handlePaste);
    if (searchBtn) searchBtn.addEventListener('click', () => initSearch(urlInput.value));

    urlInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            initSearch(urlInput.value);
        }
    });

    cancelBtn.addEventListener('click', () => {
        urlInput.value = '';
        currentUrl = '';
        switchState(emptyState);
    });

    async function initSearch(url) {
        url = url.trim();
        if (!url) return;

        currentUrl = url;
        selectedHeight = null;
        switchState(loadingState);
        showToast("Analizando video de YouTube...", "info", 3000);

        try {
            const res = await fetch('/api/info', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url })
            });
            const data = await res.json();

            if (data.error) throw new Error(data.error);

            videoThumbnail.src = data.thumbnail || '';
            videoTitle.textContent = data.title || 'Video Desconocido';
            videoDuration.textContent = formatTime(data.duration);

            qualityOptions.innerHTML = '';

            if (data.formats && data.formats.length > 0) {
                // Separar formatos free y premium
                const freeFormats = data.formats.filter(f => f.height < 1440);
                const premiumFormats = data.formats.filter(f => f.height >= 1440);

                // Primero los free (de mayor a menor)
                let firstFree = true;
                freeFormats.forEach((fmt) => {
                    const card = document.createElement('div');
                    card.className = `quality-card ${firstFree ? 'selected' : ''}`;
                    if (firstFree) { selectedHeight = fmt.height; firstFree = false; }

                    let labelText, labelClass;
                    if (fmt.height >= 1080) { labelText = 'FHD'; labelClass = 'lbl-hd'; }
                    else if (fmt.height >= 720) { labelText = 'HD'; labelClass = 'lbl-hd'; }
                    else { labelText = 'SD'; labelClass = 'lbl-sd'; }

                    card.innerHTML = `
                        <div class="qc-left">
                            <span class="qc-res">
                                ${fmt.height}p <span class="qc-lbl ${labelClass}">${labelText}</span>
                            </span>
                            <span class="qc-fps">${fmt.fps ? fmt.fps + ' fps' : ''}</span>
                        </div>
                        <div class="qc-right">.${fmt.ext}</div>
                    `;

                    card.addEventListener('click', () => {
                        document.querySelectorAll('.quality-card').forEach(c => c.classList.remove('selected'));
                        card.classList.add('selected');
                        selectedHeight = fmt.height;
                    });

                    qualityOptions.appendChild(card);
                });

                // Siempre mostrar 2K y 4K, pero verificar si el video las tiene
                const premiumTiers = [
                    { height: 1440, label: '2K', labelClass: 'lbl-2k' },
                    { height: 2160, label: '4K', labelClass: 'lbl-4k' }
                ];

                premiumTiers.forEach((tier) => {
                    const card = document.createElement('div');
                    const hasQuality = premiumFormats.some(f => f.height === tier.height);
                    const matchingFmt = premiumFormats.find(f => f.height === tier.height);
                    const fps = matchingFmt ? (matchingFmt.fps || '60') : '60';

                    card.className = 'quality-card premium-locked';

                    card.innerHTML = `
                        <div class="qc-left">
                            <span class="qc-res">
                                ${tier.height}p <span class="qc-lbl ${tier.labelClass}">${tier.label}</span>
                            </span>
                            <span class="qc-fps">${hasQuality ? fps + ' fps' : 'No disponible'}</span>
                        </div>
                        <div class="qc-right qc-premium">
                            <i class="fa-solid fa-crown"></i> PRO
                        </div>
                    `;

                    card.addEventListener('click', () => {
                        if (hasQuality) {
                            showToast(`Desbloquea ${tier.label} con la versión PRO 👑`, 'info', 4000);
                        } else {
                            showToast(`Este video no tiene resolución ${tier.label} disponible`, 'error', 3000);
                        }
                    });

                    qualityOptions.appendChild(card);
                });
                downloadBtn.disabled = false;
                downloadBtn.style.opacity = '1';
            } else {
                qualityOptions.innerHTML = '<p style="color:var(--text-muted)">No hay formatos disponibles.</p>';
                downloadBtn.disabled = true;
                downloadBtn.style.opacity = '0.5';
            }

            switchState(videoResult);
            showToast(`"${data.title}" listo para descargar`, "success", 3000);

        } catch (err) {
            console.error(err);
            showToast("Error: " + err.message, "error", 5000);
            switchState(emptyState);
        }
    }

    downloadBtn.addEventListener('click', async () => {
        if (!currentUrl || !selectedHeight) return;

        switchState(downloadProgress);
        successMessage.style.display = 'none';

        progressTitle.textContent = "Iniciando cacería de descarga...";
        progressBar.style.width = '0%';
        progressPercentage.textContent = '0%';
        progressSpeed.textContent = 'Procesando...';
        progressEta.textContent = 'ETA: --:--';

        showToast(`Descargando en ${selectedHeight}p...`, "info", 3000);

        try {
            const res = await fetch('/api/download', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: currentUrl, height: selectedHeight, folder: customFolder })
            });
            const data = await res.json();
            if (data.error) throw new Error(data.error);

            pollInterval = setInterval(() => checkDownload(data.task_id), 1000);
        } catch (err) {
            console.error(err);
            showToast("Fallo al iniciar: " + err.message, "error");
            switchState(emptyState);
        }
    });

    async function checkDownload(taskId) {
        try {
            const res = await fetch(`/api/status/${taskId}`);
            const data = await res.json();

            if (data.error) {
                clearInterval(pollInterval);
                showToast("Error: " + data.error, "error");
                switchState(emptyState);
                return;
            }

            if (data.status === 'downloading') {
                const p = parseFloat(data.progress || 0).toFixed(1);
                progressBar.style.width = p + '%';
                progressPercentage.textContent = p + '%';
                progressTitle.textContent = "Cazando audio y video...";
                progressSpeed.textContent = data.speed || '0 MiB/s';
                progressEta.textContent = `ETA: ${data.eta || '--:--'}`;

                // Wolf reacting to progress
                const wolfLogo = document.getElementById('wolfLogo');
                const wolfRing = document.getElementById('wolfRing');
                if (wolfLogo) {
                    const brightness = 1 + (p / 200);
                    wolfLogo.style.filter = `brightness(${brightness})`;
                    if (!wolfLogo.classList.contains('pulse-anim')) {
                        wolfLogo.classList.add('pulse-anim');
                        wolfLogo.style.transform = '';
                    }
                }
                if (wolfRing) {
                    const baseSpeed = 4;
                    const maxSpeed = 0.5;
                    const currentSpeed = baseSpeed - ((p / 100) * (baseSpeed - maxSpeed));
                    wolfRing.style.animationDuration = `${currentSpeed}s`;
                }

            } else if (data.status === 'completed') {
                clearInterval(pollInterval);
                progressBar.style.width = '100%';
                progressPercentage.textContent = '100%';
                progressTitle.textContent = "¡Cacería Terminada!";
                progressSpeed.textContent = "Completado";
                progressEta.textContent = "";

                // Final wolf state
                const wolfLogo = document.getElementById('wolfLogo');
                const wolfRing = document.getElementById('wolfRing');
                if (wolfLogo) {
                    wolfLogo.classList.remove('pulse-anim');
                    wolfLogo.style.transform = 'scale(1.15)';
                    wolfLogo.style.filter = 'brightness(1.5) drop-shadow(0 0 10px rgba(255, 15, 63, 0.8))';
                    wolfLogo.style.boxShadow = '0 0 40px rgba(255, 15, 63, 0.8), 0 0 60px rgba(255, 15, 63, 0.6)';
                }
                if (wolfRing) {
                    wolfRing.style.animationDuration = '10s';
                    wolfRing.style.borderColor = 'rgba(255, 15, 63, 0.2)';
                }

                successMessage.style.display = '';
                showToast("¡Descarga completada! Video en tu carpeta de Descargas.", "success", 5000);

                // Auto-limpiar y regresar al inicio después de 3 segundos
                setTimeout(() => {
                    urlInput.value = '';
                    currentUrl = '';
                    switchState(emptyState);
                }, 3000);
            } else if (data.status === 'error') {
                clearInterval(pollInterval);
                showToast("Error durante la descarga: " + data.error, "error", 6000);
                switchState(emptyState);
            }
        } catch (e) {
            console.error(e);
        }
    }

    newDownloadBtn.addEventListener('click', () => {
        urlInput.value = '';
        currentUrl = '';
        switchState(emptyState);
    });

    // ==========================================
    // SIDEBAR NAVIGATION
    // ==========================================
    const menuItems = document.querySelectorAll('.menu-item');
    menuItems.forEach((item, index) => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            menuItems.forEach(m => m.classList.remove('active'));
            item.classList.add('active');

            if (index === 0) { // Descargas
                settingsPanel.style.display = 'none';
                if (!downloadProgress.style.display || downloadProgress.style.display === 'none') {
                    if (!videoResult.style.display || videoResult.style.display === 'none') {
                        switchState(emptyState);
                    }
                }
            } else if (index === 2) { // Ajustes
                [emptyState, loadingState, videoResult, downloadProgress].forEach(el => el.style.display = 'none');
                settingsPanel.style.display = '';
                settingsPanel.classList.remove('fade-in');
                void settingsPanel.offsetWidth;
                settingsPanel.classList.add('fade-in');
                loadSettingsPanel();
            }
        });
    });

    // ==========================================
    // SETTINGS PANEL LOGIC
    // ==========================================
    async function loadSettingsPanel() {
        // Cargar info de la app
        try {
            const res = await fetch('/api/app-info');
            const info = await res.json();
            document.getElementById('appVersion').textContent = 'v' + info.app_version;
            document.getElementById('ytdlpVersion').textContent = 'v' + info.ytdlp_version;
        } catch (e) { }

        // Cargar configuracion guardada
        try {
            const res = await fetch('/api/settings');
            const settings = await res.json();
            if (settings.download_folder) {
                const short = settings.download_folder.length > 35 ? '...' + settings.download_folder.slice(-35) : settings.download_folder;
                document.getElementById('settingsFolder').textContent = short;
                customFolder = settings.download_folder;
            }
            if (settings.output_format) {
                outputFormat = settings.output_format;
                document.querySelectorAll('.btn-format').forEach(b => {
                    b.classList.toggle('active', b.dataset.format === outputFormat);
                });
            }
            if (settings.notifications !== undefined) {
                notificationsEnabled = settings.notifications;
                document.getElementById('toggleNotifications').checked = notificationsEnabled;
            }
        } catch (e) { }
    }

    // Carpeta en ajustes
    const settingsPickFolder = document.getElementById('settingsPickFolder');
    if (settingsPickFolder) {
        settingsPickFolder.addEventListener('click', async () => {
            try {
                const res = await fetch('/api/pick-folder', { method: 'POST' });
                const data = await res.json();
                if (data.folder) {
                    customFolder = data.folder;
                    const short = data.folder.length > 35 ? '...' + data.folder.slice(-35) : data.folder;
                    document.getElementById('settingsFolder').textContent = short;
                    await fetch('/api/settings', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ download_folder: data.folder })
                    });
                    showToast('Carpeta guardada', 'success', 2000);
                }
            } catch (e) { showToast('Error al elegir carpeta', 'error'); }
        });
    }

    // Formato
    document.querySelectorAll('.btn-format').forEach(btn => {
        btn.addEventListener('click', async () => {
            document.querySelectorAll('.btn-format').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            outputFormat = btn.dataset.format;
            await fetch('/api/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ output_format: outputFormat })
            });
            showToast(`Formato: ${outputFormat.toUpperCase()}`, 'success', 2000);
        });
    });

    // Notificaciones toggle
    const toggleNotif = document.getElementById('toggleNotifications');
    if (toggleNotif) {
        toggleNotif.addEventListener('change', async () => {
            notificationsEnabled = toggleNotif.checked;
            await fetch('/api/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ notifications: notificationsEnabled })
            });
        });
    }

    // Actualizar yt-dlp
    const btnUpdateYtdlp = document.getElementById('btnUpdateYtdlp');
    if (btnUpdateYtdlp) {
        btnUpdateYtdlp.addEventListener('click', async () => {
            btnUpdateYtdlp.classList.add('updating');
            btnUpdateYtdlp.innerHTML = '<i class="fa-solid fa-arrows-rotate"></i> Actualizando...';
            showToast('Actualizando yt-dlp, esto puede tardar...', 'info', 5000);
            try {
                const res = await fetch('/api/update-ytdlp', { method: 'POST' });
                const data = await res.json();
                if (data.success) {
                    showToast('¡yt-dlp actualizado correctamente!', 'success', 4000);
                    loadSettingsPanel();
                } else {
                    showToast('Error: ' + (data.error || 'desconocido'), 'error', 5000);
                }
            } catch (e) {
                showToast('Error de conexión', 'error');
            }
            btnUpdateYtdlp.classList.remove('updating');
            btnUpdateYtdlp.innerHTML = '<i class="fa-solid fa-arrows-rotate"></i> Actualizar';
        });
    }

    // Buscar actualizaciones de la app
    const btnCheckUpdate = document.getElementById('btnCheckUpdate');
    if (btnCheckUpdate) {
        btnCheckUpdate.addEventListener('click', async () => {
            btnCheckUpdate.classList.add('updating');
            try {
                const res = await fetch('/api/check-app-update');
                const data = await res.json();
                if (data.update_available) {
                    showToast(`¡Nueva versión ${data.latest} disponible!`, 'success', 6000);
                } else {
                    showToast('Ya tienes la última versión', 'success', 3000);
                }
            } catch (e) {
                showToast('No se pudo verificar', 'error');
            }
            btnCheckUpdate.classList.remove('updating');
        });
    }

    // Activar PRO
    const btnPro = document.getElementById('btnActivatePro');
    if (btnPro) {
        btnPro.addEventListener('click', () => {
            showToast('Próximamente: Activación PRO', 'info', 3000);
        });
    }
});
