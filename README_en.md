# Serial Debugger Tool

A pure frontend web serial debugging tool based on the Web Serial API. No desktop application installation required - debug serial communication directly in your browser.

## Features

- **Serial Connection Configuration**
  - Common baud rates: 9600, 19200, 38400, 57600, 115200, 230400, 460800, 921600
  - Custom baud rate support
  - Data bits: 7, 8
  - Stop bits: 1, 2
  - Parity: None, Odd, Even
  - Flow control: None, Hardware

- **Data Transmission**
  - Text mode sending (with optional newline)
  - HEX mode sending (space-separated HEX format)
  - Send history (up to 20 entries)
  - Shortcut: Ctrl+Enter for quick send

- **Data Reception**
  - Real-time data display
  - HEX display mode
  - Auto-scroll to latest data
  - Clear receive area
  - Save received data to file

- **UI Features**
  - Light/Dark theme toggle (preference auto-saved)
  - Real-time connection status
  - TX/RX byte statistics
  - Real-time clock display
  - Responsive layout for mobile devices

## Browser Requirements

Requires a browser with **Web Serial API** support:
- Google Chrome 89+
- Microsoft Edge 89+

## Usage

1. Open `index.html` directly in your browser
2. Click "Connect" button and select the serial port
3. Configure serial parameters (baud rate, data bits, etc.)
4. Enter data in the send area, click "Send" or use Ctrl+Enter
5. Received data will be displayed in real-time in the receive area

## Project Structure

```
serial-debugger/
├── index.html          # Main page
├── css/
│   └── styles.css      # Stylesheet
├── js/
│   └── main.js         # Core logic
├── icon_serial.png     # Favicon
└── .gitignore          # Git ignore file
```

## Tech Stack

- Pure HTML/CSS/JavaScript
- Web Serial API
- No external dependencies

## License

MIT License
