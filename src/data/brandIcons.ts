/**
 * @file brandIcons.ts
 * Hand-picked Simple Icons slugs, for popular apps whose icon can't be matched
 * automatically (lib/simpleIcons.ts), usually because Simple Icons took the mark
 * from a repository or a site on another domain than the app's homepage.
 *
 * Keyed by package name as the Homebrew API spells it. Check the icon on
 * https://simpleicons.org before adding one: the same name is often another brand.
 */
export const BRAND_ICON_SLUGS: Readonly<Record<string, string>> = {
    'Anki': 'anki',
    'Audacity': 'audacity',
    'Claude': 'claude',
    'Cryptomator': 'cryptomator',
    'draw.io Desktop': 'diagramsdotnet',
    'DuckDuckGo': 'duckduckgo',
    'Gemini': 'googlegemini',
    'Ghostty': 'ghostty',
    'GIMP': 'gimp',
    'GitHub Desktop': 'github',
    'iTerm2': 'iterm2',
    'Joplin': 'joplin',
    'KeePassXC': 'keepassxc',
    'LibreOffice': 'libreoffice',
    'LocalSend': 'localsend',
    'Mozilla Firefox': 'firefox',
    'Notion': 'notion',
    'Ollama': 'ollama',
    'Podman Desktop': 'podman',
    'Postgres': 'postgresql',
    'Postman': 'postman',
    'ProtonVPN': 'protonvpn',
    'RustDesk': 'rustdesk',
    'Steam': 'steam',
    'Todoist': 'todoist',
    'Transmission': 'transmission',
    'WeChat for Mac': 'wechat',
    'WezTerm': 'wezterm',
    'WhatsApp': 'whatsapp',
    'Wireshark': 'wireshark',
    'Zen Browser': 'zenbrowser',
    'Zoom': 'zoom',
};
