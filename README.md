# JSON Formatter & Viewer

A simple, secure, and user-friendly web-based tool for formatting, minifying, validating, and viewing JSON and NDJSON data. All processing happens locally in your browser—your data never leaves your device.

---

## Features

- **Format and Validate JSON**: Beautify and validate your JSON or NDJSON instantly.
- **Minify JSON**: Compress JSON or NDJSON to a compact format.
- **Copy/Paste Support**: Easily copy or paste JSON data with one click.
- **Load from URL**: Fetch and load JSON from a public URL (the server must allow cross-origin requests, or the browser blocks it).
- **Tree View**: Browse your JSON as a collapsible tree, with Expand all / Collapse all.
- **Secure Local Processing**: Your JSON is never uploaded; everything runs in your browser.
- **Keyboard Shortcuts**: Press Enter to load a URL and Escape to close dialogs.

---

## Getting Started

1. **Clone or Download** this repository.
2. Open `index.html` in your web browser. No build step or server required.

---

## Usage

- **Paste** your JSON or NDJSON into the textarea.
- Click **Format JSON** to beautify and validate.
- Click **Minify** to compress the data.
- Use **Copy** and **Paste** buttons for clipboard operations.
- Click **Load JSON** to fetch data from a URL.
- Switch to the **View** tab to browse the JSON as a collapsible tree. Click a row to expand or collapse it, or use **Expand all** / **Collapse all**.
- NDJSON (one JSON value per line) is detected automatically. Format pretty-prints each record with a blank line between them; Minify turns them back into one record per line.
- Click **About** for more information and contact details.

---

## File Structure

- `index.html` – Main HTML file containing the UI and all JavaScript logic.
- `styles.css` – CSS file for styling the application.

---

## Security & Privacy

- **All processing is local**: Your JSON is never sent anywhere. The only network request is the one you make with **Load JSON**.
- **Clipboard access**: Uses browser APIs for copy/paste. Permissions may be required.
- **No tracking or analytics**: This tool does not collect or store any user data.

---

## Contributing

Contributions, bug reports, and suggestions are welcome! Please open an issue or submit a pull request.

---

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.

---

## Contact

- **Email**: [gevorg.gevorgyan1@gmail.com](mailto:gevorg.gevorgyan1@gmail.com)
- **GitHub**: [github.com/Gvo87/jsonviewer](https://github.com/Gvo87/jsonviewer)

---

## Acknowledgements

- Inspired by other open-source JSON viewers and formatters.
- Built with plain HTML, CSS, and JavaScript for maximum compatibility and privacy. 
