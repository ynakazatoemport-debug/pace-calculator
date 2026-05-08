document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('pace-input');
    const calcBtn = document.getElementById('calc-btn');
    const errorMsg = document.getElementById('error-message');
    const resultsSec = document.getElementById('results');
    const themeToggle = document.getElementById('theme-toggle');
    const copyBtn = document.getElementById('copy-btn');

    // UI state
    let splitMode = 100; // 100 or 400
    let swTrackLength = 400; // 400 or 450

    // Register Service Worker for PWA
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js').catch(err => console.log('SW registration failed:', err));
    }

    // Theme initialization
    const currentTheme = localStorage.getItem('theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', currentTheme);
    updateThemeIcon(currentTheme);

    themeToggle.addEventListener('click', () => {
        const theme = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
        updateThemeIcon(theme);
        
        // Update meta theme-color for mobile browsers
        const metaThemeColor = document.querySelector('meta[name="theme-color"]');
        if (metaThemeColor) {
            metaThemeColor.setAttribute('content', theme === 'dark' ? '#000000' : '#f2f2f7');
        }
    });

    function updateThemeIcon(theme) {
        themeToggle.textContent = theme === 'light' ? '🌙' : '☀️';
    }

    // Input Handling for smooth deletion and auto-colon formatting
    input.addEventListener('input', function(e) {
        let v = this.value.replace(/[^0-9]/g, '');
        
        if (v.length > 4) v = v.substring(0, 4);

        if (v.length === 0) {
            this.value = '';
        } else if (v.length === 1) {
            if (this.value.includes(':')) {
                this.value = v + ':';
            } else {
                this.value = v;
            }
        } else if (v.length === 2) {
            this.value = v.substring(0, 1) + ':' + v.substring(1, 2);
        } else if (v.length === 3) {
            this.value = v.substring(0, 1) + ':' + v.substring(1, 3);
        } else if (v.length === 4) {
            this.value = v.substring(0, 2) + ':' + v.substring(2, 4);
        }

        // Live Calculate if valid
        if (isValidPace(this.value)) {
            calculateAndShow(this.value);
            errorMsg.classList.add('hidden');
        } else {
            // Hide results if empty
            if (this.value === '') {
                resultsSec.classList.add('hidden');
                errorMsg.classList.add('hidden');
            }
        }
    });

    // Handle 'Enter' key
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            input.blur(); // Dismiss keyboard
            triggerCalculation();
        }
    });

    // Calculate Button
    calcBtn.addEventListener('click', () => {
        input.blur();
        triggerCalculation();
    });

    function triggerCalculation() {
        if (isValidPace(input.value)) {
            calculateAndShow(input.value);
            errorMsg.classList.add('hidden');
        } else {
            showError('正しいタイムを入力してください（例：3:10）');
        }
    }

    // Quick Select Buttons
    document.querySelectorAll('.quick-select button').forEach(btn => {
        btn.addEventListener('click', () => {
            input.value = btn.textContent;
            calculateAndShow(input.value);
            errorMsg.classList.add('hidden');
        });
    });

    // Adjust Buttons (+1s, -5s, etc)
    document.querySelectorAll('.adjust-buttons button').forEach(btn => {
        btn.addEventListener('click', () => {
            if (!isValidPace(input.value)) return;
            const adj = parseInt(btn.getAttribute('data-adj'), 10);
            const totalSec = parseTimeToSeconds(input.value);
            let newSec = totalSec + adj;
            if (newSec <= 0) newSec = 1; // Minimum 1 second pace
            
            const newPace = formatSecondsToTime(newSec);
            input.value = newPace;
            calculateAndShow(newPace);
        });
    });

    // Copy Button
    copyBtn.addEventListener('click', () => {
        const text = generateCopyText();
        navigator.clipboard.writeText(text).then(() => {
            const originalText = copyBtn.textContent;
            copyBtn.textContent = 'コピー完了!';
            setTimeout(() => {
                copyBtn.textContent = originalText;
            }, 2000);
        });
    });

    // PWA Install Prompt
    let deferredPrompt;
    const installBanner = document.getElementById('install-banner');
    const installBtn = document.getElementById('install-btn');
    const closeInstallBtn = document.getElementById('close-install-btn');

    window.addEventListener('beforeinstallprompt', (e) => {
        // Prevent Chrome 67 and earlier from automatically showing the prompt
        e.preventDefault();
        // Stash the event so it can be triggered later
        deferredPrompt = e;
        // Update UI notify the user they can add to home screen
        installBanner.classList.remove('hidden');
    });

    if (installBtn) {
        installBtn.addEventListener('click', async () => {
            installBanner.classList.add('hidden');
            if (deferredPrompt) {
                deferredPrompt.prompt();
                const { outcome } = await deferredPrompt.userChoice;
                console.log(`User response to the install prompt: ${outcome}`);
                deferredPrompt = null;
            }
        });
    }

    if (closeInstallBtn) {
        closeInstallBtn.addEventListener('click', () => {
            installBanner.classList.add('hidden');
        });
    }

    // Tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            const target = btn.getAttribute('data-target');
            document.getElementById(target).classList.add('active');
            
            if (target === 'tab-stopwatch') {
                updateStopwatchTargetPace();
            }
        });
    });

    // Calc Split Mode Toggle
    document.querySelectorAll('.split-mode-control .seg-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.split-mode-control .seg-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            splitMode = parseInt(btn.getAttribute('data-mode'), 10);
            if (isValidPace(input.value)) {
                calculateAndShow(input.value);
            }
        });
    });

    // Stopwatch Track Toggle
    const swTrackSelect = document.getElementById('sw-track-select');
    swTrackSelect.addEventListener('change', (e) => {
        swTrackLength = parseInt(e.target.value, 10);
        updateStopwatchTargetPace();
        renderLapList(); // Re-calculate diffs for existing laps
    });

    // Stopwatch Adjust Buttons
    document.querySelectorAll('.sw-adj-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (!isValidPace(input.value)) {
                // If no pace set, set a default to adjust from
                input.value = "5:00"; 
            }
            const adj = parseInt(btn.getAttribute('data-adj'), 10);
            const totalSec = parseTimeToSeconds(input.value);
            let newSec = totalSec + adj;
            if (newSec <= 0) newSec = 1;
            
            const newPace = formatSecondsToTime(newSec);
            input.value = newPace;
            calculateAndShow(newPace); // update calculator tab too
            updateStopwatchTargetPace();
            renderLapList(); // recalculate existing lap diffs
        });
    });

    // Validation
    function isValidPace(val) {
        if (!val || val.length < 4) return false; // Require at least m:ss
        const parts = val.split(':');
        if (parts.length !== 2) return false;
        if (parts[1].length !== 2) return false; // Require exactly 2 digits for seconds
        
        const m = parseInt(parts[0], 10);
        const s = parseInt(parts[1], 10);
        
        if (isNaN(m) || isNaN(s)) return false;
        if (s >= 60) return false;
        if (m === 0 && s === 0) return false;
        return true;
    }

    function showError(msg) {
        errorMsg.textContent = msg;
        errorMsg.classList.remove('hidden');
        resultsSec.classList.add('hidden');
    }

    function parseTimeToSeconds(val) {
        const parts = val.split(':');
        const m = parseInt(parts[0], 10) || 0;
        const s = parseInt(parts[1], 10) || 0;
        return m * 60 + s;
    }

    function formatSecondsToTime(sec, allowHours = false) {
        sec = Math.round(sec);
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = sec % 60;
        
        let res = '';
        if (h > 0 || allowHours) {
            res += h + ':';
            res += m.toString().padStart(2, '0') + ':';
        } else {
            res += m + ':';
        }
        res += s.toString().padStart(2, '0');
        return res;
    }

    function calculateAndShow(val) {
        const paceSec = parseTimeToSeconds(val);
        
        // Summaries
        document.getElementById('summary-1km').textContent = formatSecondsToTime(paceSec);
        document.getElementById('summary-100m').textContent = formatSecondsToTime(paceSec / 10);

        // Splits 100m - 1000m or custom split up to 5000m
        const splitTbody = document.getElementById('split-tbody');
        splitTbody.innerHTML = '';
        
        let distances = [];
        if (splitMode === 100) {
            for (let d = 100; d <= 1000; d += 100) distances.push(d);
        } else {
            for (let d = splitMode; d <= 5000; d += splitMode) distances.push(d);
            if (distances[distances.length - 1] !== 5000) distances.push(5000);
        }

        distances.forEach(d => {
            const t = paceSec * (d / 1000);
            const tr = document.createElement('tr');
            if (d === 1000 && splitMode === 100) tr.className = 'row-blue';
            if (d === 5000 && splitMode !== 100) tr.className = 'row-green';
            
            const tdDist = document.createElement('td');
            tdDist.textContent = d + 'm';
            const tdTime = document.createElement('td');
            tdTime.textContent = formatSecondsToTime(t, t >= 3600);
            
            tr.appendChild(tdDist);
            tr.appendChild(tdTime);
            splitTbody.appendChild(tr);
        });

        // Long distances
        const longTbody = document.getElementById('long-tbody');
        longTbody.innerHTML = '';
        const longDistances = [
            { label: '1500m', d: 1500 },
            { label: '3000m', d: 3000 },
            { label: '5000m', d: 5000 },
            { label: '10000m', d: 10000 }
        ];

        longDistances.forEach(item => {
            const t = paceSec * (item.d / 1000);
            const tr = document.createElement('tr');
            tr.className = 'row-green';
            
            const tdDist = document.createElement('td');
            tdDist.textContent = item.label;
            const tdTime = document.createElement('td');
            tdTime.textContent = formatSecondsToTime(t, t >= 3600);
            
            tr.appendChild(tdDist);
            tr.appendChild(tdTime);
            longTbody.appendChild(tr);
        });

        // Show results with restart animation
        resultsSec.classList.remove('hidden');
        resultsSec.style.animation = 'none';
        resultsSec.offsetHeight; // trigger reflow
        resultsSec.style.animation = null;
    }

    function generateCopyText() {
        const paceVal = input.value;
        const paceSec = parseTimeToSeconds(paceVal);
        let text = `1km: ${formatSecondsToTime(paceSec)}\n`;
        text += `100m: ${formatSecondsToTime(paceSec / 10)}\n\n`;
        
        text += `【100m刻み】\n`;
        for (let d = 100; d <= 1000; d += 100) {
            text += `${d}m: ${formatSecondsToTime(paceSec * (d / 1000))}\n`;
        }
        
        text += `\n【長距離】\n`;
        text += `1500m: ${formatSecondsToTime(paceSec * 1.5)}\n`;
        text += `3000m: ${formatSecondsToTime(paceSec * 3.0)}\n`;
        text += `5000m: ${formatSecondsToTime(paceSec * 5.0, paceSec * 5.0 >= 3600)}\n`;
        text += `10000m: ${formatSecondsToTime(paceSec * 10.0, paceSec * 10.0 >= 3600)}\n`;
        
        return text;
    }

    // Stopwatch Logic
    const swTimerDisplay = document.getElementById('sw-timer');
    const swStartStopBtn = document.getElementById('sw-start-stop-btn');
    const swLapResetBtn = document.getElementById('sw-lap-reset-btn');
    const swTargetPaceDisplay = document.getElementById('sw-target-pace');
    const swLapList = document.getElementById('sw-lap-list');

    let swStartTime = 0;
    let swElapsedTime = 0;
    let swIsRunning = false;
    let swAnimFrame;
    let swLaps = [];
    let swTargetSec = 0;

    function updateStopwatchTargetPace() {
        if (isValidPace(input.value)) {
            const paceSec = parseTimeToSeconds(input.value);
            swTargetSec = paceSec * (swTrackLength / 1000);
            swTargetPaceDisplay.textContent = input.value;
        } else {
            swTargetSec = 0;
            swTargetPaceDisplay.textContent = '--:--';
        }
    }

    function formatSwTime(ms) {
        const totalSec = Math.floor(ms / 1000);
        const m = Math.floor(totalSec / 60);
        const s = totalSec % 60;
        const cs = Math.floor((ms % 1000) / 10);
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${cs.toString().padStart(2, '0')}`;
    }

    function updateSwDisplay() {
        swTimerDisplay.textContent = formatSwTime(swElapsedTime);
    }

    function swTick(now) {
        if (!swIsRunning) return;
        swElapsedTime = now - swStartTime;
        updateSwDisplay();
        swAnimFrame = requestAnimationFrame(swTick);
    }

    swStartStopBtn.addEventListener('click', () => {
        if (swIsRunning) {
            // Stop
            swIsRunning = false;
            cancelAnimationFrame(swAnimFrame);
            swStartStopBtn.textContent = 'スタート';
            swStartStopBtn.classList.remove('running');
            swLapResetBtn.textContent = 'リセット';
        } else {
            // Start
            swIsRunning = true;
            swStartTime = performance.now() - swElapsedTime;
            swAnimFrame = requestAnimationFrame(swTick);
            swStartStopBtn.textContent = 'ストップ';
            swStartStopBtn.classList.add('running');
            swLapResetBtn.textContent = 'ラップ';
        }
    });

    swLapResetBtn.addEventListener('click', () => {
        if (swIsRunning) {
            // Lap
            const lapTimeTotal = swElapsedTime;
            const prevLapTotal = swLaps.length > 0 ? swLaps[swLaps.length - 1].totalMs : 0;
            const lapTime = lapTimeTotal - prevLapTotal;
            
            swLaps.push({ lapMs: lapTime, totalMs: lapTimeTotal });
            renderLapList();
        } else {
            // Reset
            swElapsedTime = 0;
            swLaps = [];
            updateSwDisplay();
            renderLapList();
            swLapResetBtn.textContent = 'ラップ';
        }
    });

    function formatDiff(diffSec) {
        if (diffSec === 0) return '±0.00';
        const sign = diffSec > 0 ? '+' : '';
        return `${sign}${diffSec.toFixed(2)}`;
    }

    function renderLapList() {
        swLapList.innerHTML = '';
        for (let i = swLaps.length - 1; i >= 0; i--) {
            const lap = swLaps[i];
            const lapNum = i + 1;
            
            const row = document.createElement('div');
            row.className = 'lap-row';
            
            const colLap = document.createElement('div');
            colLap.className = 'col-lap';
            colLap.textContent = `Lap${lapNum}`;
            
            const colTime = document.createElement('div');
            colTime.className = 'col-time';
            colTime.innerHTML = `${formatSwTime(lap.lapMs)}<br><span style="font-size:11px;color:var(--text-sub)">${formatSwTime(lap.totalMs)}</span>`;
            
            const colDiff = document.createElement('div');
            colDiff.className = 'col-diff';
            
            const colConv = document.createElement('div');
            colConv.className = 'col-conv';

            const lapSec = lap.lapMs / 1000;
            const conv1kmSecLap = lapSec * (1000 / swTrackLength);
            
            colConv.textContent = `${formatSecondsToTime(Math.floor(conv1kmSecLap))}/km`;

            if (swTargetSec > 0) {
                const diffSecLap = lapSec - swTargetSec;
                
                colDiff.textContent = formatDiff(diffSecLap);
                
                if (diffSecLap < -0.5) {
                    colDiff.classList.add('diff-fast');
                } else if (diffSecLap > 0.5) {
                    colDiff.classList.add('diff-slow');
                } else {
                    colDiff.classList.add('diff-on-pace');
                }
            } else {
                colDiff.textContent = '-';
            }

            row.appendChild(colLap);
            row.appendChild(colTime);
            row.appendChild(colDiff);
            row.appendChild(colConv);
            
            swLapList.appendChild(row);
        }
    }
});
