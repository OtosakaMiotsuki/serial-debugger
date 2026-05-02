(function() {
    'use strict';

    const SerialDebugger = {
        port: null,
        reader: null,
        writer: null,
        isConnected: false,
        readLoopPromise: null,
        textDecoder: null,
        rxCount: 0,
        txCount: 0,
        sendHistory: [],
        maxHistoryLength: 20,

        init() {
            this.cacheElements();
            this.bindEvents();
            this.checkSerialApiSupport();
            this.initTheme();
            this.updateTime();
            setInterval(() => this.updateTime(), 1000);
            console.log('串口调试工具已加载');
        },

        cacheElements() {
            this.elements = {
                themeToggle: document.getElementById('themeToggle'),
                connectBtn: document.getElementById('connectBtn'),
                disconnectBtn: document.getElementById('disconnectBtn'),
                sendBtn: document.getElementById('sendBtn'),
                clearSendBtn: document.getElementById('clearSendBtn'),
                clearReceiveBtn: document.getElementById('clearReceiveBtn'),
                saveReceiveBtn: document.getElementById('saveReceiveBtn'),
                sendData: document.getElementById('sendData'),
                receiveData: document.getElementById('receiveData'),
                baudRate: document.getElementById('baudRate'),
                customBaudRate: document.getElementById('customBaudRate'),
                dataBits: document.getElementById('dataBits'),
                stopBits: document.getElementById('stopBits'),
                parity: document.getElementById('parity'),
                flowControl: document.getElementById('flowControl'),
                sendHex: document.getElementById('sendHex'),
                sendNewline: document.getElementById('sendNewline'),
                sendHistory: document.getElementById('sendHistory'),
                receiveHex: document.getElementById('receiveHex'),
                autoScroll: document.getElementById('autoScroll'),
                connectionStatus: document.getElementById('connectionStatus'),
                portInfo: document.getElementById('portInfo'),
                currentTime: document.getElementById('currentTime'),
                apiSupportStatus: document.getElementById('apiSupportStatus'),
                rxCount: document.getElementById('rxCount'),
                txCount: document.getElementById('txCount')
            };
        },

        bindEvents() {
            this.elements.themeToggle.addEventListener('click', () => this.toggleTheme());
            this.elements.connectBtn.addEventListener('click', () => this.connect());
            this.elements.disconnectBtn.addEventListener('click', () => this.disconnect());
            this.elements.sendBtn.addEventListener('click', () => this.sendData());
            this.elements.clearSendBtn.addEventListener('click', () => this.clearSendArea());
            this.elements.clearReceiveBtn.addEventListener('click', () => this.clearReceiveArea());
            this.elements.saveReceiveBtn.addEventListener('click', () => this.saveData());
            this.elements.sendData.addEventListener('keydown', (e) => this.handleSendKeydown(e));
            this.elements.baudRate.addEventListener('change', () => this.toggleCustomBaud());
        },

        initTheme() {
            const savedTheme = localStorage.getItem('serial-debugger-theme');
            if (savedTheme === 'dark') {
                document.body.classList.add('dark-theme');
                this.elements.themeToggle.textContent = '☀️';
            }
        },

        toggleTheme() {
            document.body.classList.toggle('dark-theme');
            const isDark = document.body.classList.contains('dark-theme');
            this.elements.themeToggle.textContent = isDark ? '☀️' : '🌙';
            localStorage.setItem('serial-debugger-theme', isDark ? 'dark' : 'light');
        },

        toggleCustomBaud() {
            const isCustom = this.elements.baudRate.value === 'custom';
            this.elements.customBaudRate.style.display = isCustom ? 'block' : 'none';
            if (isCustom) {
                this.elements.customBaudRate.focus();
            }
        },

        checkSerialApiSupport() {
            if ('serial' in navigator) {
                this.elements.apiSupportStatus.textContent = 'Web Serial API 已支持';
                this.elements.apiSupportStatus.classList.add('supported');
            } else {
                this.elements.apiSupportStatus.textContent = 'Web Serial API 不支持，请使用 Chrome/Edge 浏览器';
                this.elements.apiSupportStatus.parentElement.classList.add('unsupported');
            }
        },

        async connect() {
            if (!('serial' in navigator)) {
                alert('当前浏览器不支持 Web Serial API，请使用 Chrome 或 Edge 浏览器');
                return;
            }

            try {
                this.port = await navigator.serial.requestPort();
                const config = this.getSerialConfig();
                await this.port.open(config);

                this.isConnected = true;
                this.textDecoder = new TextDecoder('utf-8', { stream: true });
                this.updateConnectionStatus(true);
                this.startReading();

                console.log('串口已连接', config);
            } catch (error) {
                if (error.name === 'NotFoundError') {
                    console.log('用户取消了串口选择');
                    return;
                }
                console.error('连接串口失败:', error);
                alert('连接串口失败: ' + error.message);
            }
        },

        getSerialConfig() {
            let baudRate;
            if (this.elements.baudRate.value === 'custom') {
                baudRate = parseInt(this.elements.customBaudRate.value) || 115200;
            } else {
                baudRate = parseInt(this.elements.baudRate.value);
            }
            return {
                baudRate: baudRate,
                dataBits: parseInt(this.elements.dataBits.value),
                stopBits: parseInt(this.elements.stopBits.value),
                parity: this.elements.parity.value,
                flowControl: this.elements.flowControl.value
            };
        },

        async disconnect() {
            try {
                this.isConnected = false;

                if (this.reader) {
                    await this.reader.cancel();
                }

                if (this.readLoopPromise) {
                    await this.readLoopPromise;
                    this.readLoopPromise = null;
                }

                if (this.port) {
                    await this.port.close();
                    this.port = null;
                }

                this.reader = null;
                this.textDecoder = null;
                this.updateConnectionStatus(false);
                console.log('串口已断开');
            } catch (error) {
                console.error('断开串口失败:', error);
                this.isConnected = false;
                this.reader = null;
                this.readLoopPromise = null;
                this.port = null;
                this.textDecoder = null;
                this.updateConnectionStatus(false);
            }
        },

        async startReading() {
            this.readLoopPromise = (async () => {
                while (this.isConnected && this.port && this.port.readable) {
                    this.reader = this.port.readable.getReader();
                    try {
                        while (true) {
                            const { value, done } = await this.reader.read();
                            if (done) break;
                            if (value) {
                                this.handleReceivedData(value);
                            }
                        }
                    } catch (error) {
                        if (this.isConnected) {
                            console.error('读取数据失败:', error);
                        }
                    } finally {
                        try {
                            this.reader.releaseLock();
                        } catch (e) {
                        }
                        this.reader = null;
                    }
                }
            })();
        },

        handleReceivedData(value) {
            this.rxCount += value.length;
            this.elements.rxCount.textContent = this.rxCount;

            const receivedText = this.textDecoder.decode(value, { stream: true });

            if (this.elements.receiveHex.checked) {
                const hexString = Array.from(new Uint8Array(value.buffer || value))
                    .map(b => b.toString(16).padStart(2, '0').toUpperCase())
                    .join(' ');
                this.appendToReceiveArea(hexString + ' ');
            } else {
                this.appendToReceiveArea(receivedText);
            }
        },

        appendToReceiveArea(text) {
            this.elements.receiveData.value += text;
            if (this.elements.autoScroll.checked) {
                this.elements.receiveData.scrollTop = this.elements.receiveData.scrollHeight;
            }
        },

        async sendData() {
            if (!this.isConnected || !this.port.writable) {
                console.warn('串口未连接，无法发送数据');
                return;
            }

            const data = this.elements.sendData.value;
            if (!data.trim()) return;

            try {
                this.writer = this.port.writable.getWriter();

                let bytesToSend;
                if (this.elements.sendHex.checked) {
                    bytesToSend = this.parseHexData(data);
                } else {
                    let sendData = data;
                    if (this.elements.sendNewline.checked) {
                        sendData += '\r\n';
                    }
                    const encoder = new TextEncoder();
                    bytesToSend = encoder.encode(sendData);
                }

                await this.writer.write(bytesToSend);
                this.txCount += bytesToSend.length;
                this.elements.txCount.textContent = this.txCount;

                this.addToHistory(data);
                this.elements.sendData.value = '';

                console.log('数据已发送', bytesToSend);
            } catch (error) {
                console.error('发送数据失败:', error);
                alert('发送数据失败: ' + error.message);
            } finally {
                if (this.writer) {
                    this.writer.releaseLock();
                    this.writer = null;
                }
            }
        },

        parseHexData(hexString) {
            const hexValues = hexString.trim().split(/\s+/);
            const bytes = new Uint8Array(hexValues.length);
            for (let i = 0; i < hexValues.length; i++) {
                bytes[i] = parseInt(hexValues[i], 16);
            }
            return bytes;
        },

        handleSendKeydown(e) {
            if (e.key === 'Enter' && e.ctrlKey) {
                e.preventDefault();
                this.sendData();
            }
        },

        addToHistory(data) {
            if (!data.trim()) return;

            const existingIndex = this.sendHistory.indexOf(data);
            if (existingIndex !== -1) {
                this.sendHistory.splice(existingIndex, 1);
            }

            this.sendHistory.unshift(data);
            if (this.sendHistory.length > this.maxHistoryLength) {
                this.sendHistory.pop();
            }

            this.updateHistoryDropdown();
        },

        updateHistoryDropdown() {
            const select = this.elements.sendHistory;
            select.innerHTML = '<option value="">选择发送历史</option>';

            this.sendHistory.forEach((item, index) => {
                const option = document.createElement('option');
                option.value = item;
                option.textContent = item.length > 50 ? item.substring(0, 50) + '...' : item;
                select.appendChild(option);
            });

            select.addEventListener('change', () => {
                if (select.value) {
                    this.elements.sendData.value = select.value;
                }
            });
        },

        clearSendArea() {
            this.elements.sendData.value = '';
        },

        clearReceiveArea() {
            this.elements.receiveData.value = '';
            this.rxCount = 0;
            this.elements.rxCount.textContent = '0';
        },

        saveData() {
            const data = this.elements.receiveData.value;
            if (!data) {
                alert('没有可保存的数据');
                return;
            }

            const blob = new Blob([data], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `serial_data_${new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-')}.txt`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            console.log('数据已保存');
        },

        updateConnectionStatus(connected) {
            if (connected) {
                this.elements.connectionStatus.textContent = '已连接';
                this.elements.connectionStatus.classList.remove('disconnected');
                this.elements.connectionStatus.classList.add('connected');
                this.elements.connectBtn.disabled = true;
                this.elements.disconnectBtn.disabled = false;
                this.elements.sendBtn.disabled = false;
                const config = this.getSerialConfig();
                this.elements.portInfo.textContent = `波特率: ${config.baudRate}`;
            } else {
                this.elements.connectionStatus.textContent = '未连接';
                this.elements.connectionStatus.classList.remove('connected');
                this.elements.connectionStatus.classList.add('disconnected');
                this.elements.connectBtn.disabled = false;
                this.elements.disconnectBtn.disabled = true;
                this.elements.sendBtn.disabled = true;
                this.elements.portInfo.textContent = '--';
            }
        },

        updateTime() {
            const now = new Date();
            const timeString = now.toLocaleString('zh-CN', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            });
            this.elements.currentTime.textContent = timeString;
        }
    };

    document.addEventListener('DOMContentLoaded', () => {
        SerialDebugger.init();
    });
})();
