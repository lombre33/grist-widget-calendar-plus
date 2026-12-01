import urllib.parse
I = {
 'pin': "<path d='M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z'/><circle cx='12' cy='10' r='2.5'/>",
 'clock': "<circle cx='12' cy='12' r='9'/><path d='M12 7v5l3 2'/>",
 'cal': "<rect x='3' y='5' width='18' height='16' rx='2'/><path d='M3 10h18M8 3v4M16 3v4'/>",
 'users': "<circle cx='9' cy='8' r='3.5'/><path d='M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c2 .7 3.2 2.5 3.5 5.4'/>",
 'check': "<path d='M5 12.5l4.5 4.5L19 7.5'/>",
 'q': "<circle cx='12' cy='12' r='9'/><path d='M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01'/>",
 'x': "<path d='M6 6l12 12M18 6L6 18'/>",
 'link': "<path d='M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'/>",
 'tag': "<path d='M3 12V4h8l10 10-8 8z'/><circle cx='7.5' cy='8.5' r='1.5'/>",
 'chart': "<path d='M4 20V10M10 20V4M16 20v-7M22 20H2'/>",
 'doc': "<path d='M6 2h9l5 5v15H6z'/><path d='M14 2v6h6M9 13h8M9 17h6'/>",
 'ext': "<path d='M14 4h6v6M20 4l-9 9M18 14v6H4V6h6'/>",
 'star': "<path d='M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z'/>",
 'plus': "<path d='M12 5v14M5 12h14'/>",
 'down': "<path d='M12 3v12M7 10l5 5 5-5M5 21h14'/>",
 'share': "<path d='M12 15V3M7 8l5-5 5 5M5 21h14'/>",
 'print': "<path d='M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z'/>",
 'info': "<circle cx='12' cy='12' r='9'/><path d='M12 11v6M12 7.5v.01'/>",
 'warn': "<path d='M12 3l10 18H2z'/><path d='M12 10v5M12 18v.01'/>",
 'undo': "<path d='M9 14L4 9l5-5'/><path d='M4 9h11a5 5 0 0 1 0 10h-3'/>",
 'redo': "<path d='M15 14l5-5-5-5'/><path d='M20 9H9a5 5 0 0 0 0 10h3'/>",
 'side': "<rect x='3' y='4' width='18' height='16' rx='2'/><path d='M9 4v16'/>",
 'filter': "<path d='M3 5h18l-7 8v6l-4 2v-8z'/>",
 'person': "<circle cx='12' cy='8' r='4'/><path d='M4 21c1-4.5 4.2-6.5 8-6.5s7 2 8 6.5'/>",
 'table': "<rect x='3' y='4' width='18' height='16' rx='2'/><path d='M3 10h18M9 10v10'/>",
 'bolt': "<path d='M13 2L4 14h7l-1 8 9-12h-7z'/>",
 'left': "<path d='M15 18l-6-6 6-6'/>",
 'right': "<path d='M9 18l6-6-6-6'/>",
 'down2': "<path d='M6 9l6 6 6-6'/>",
 'gear': "<circle cx='12' cy='12' r='3'/><path d='M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1'/>",
 'num': "<path d='M5 9h14M5 15h14M10 4L8 20M16 4l-2 16'/>",
 'toggle': "<rect x='2' y='7' width='20' height='10' rx='5'/><circle cx='16' cy='12' r='3'/>",
 'text': "<path d='M4 6h16M4 12h16M4 18h10'/>",
 'list': "<path d='M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'/>",
 'form': "<rect x='4' y='3' width='16' height='18' rx='2'/><path d='M8 8h8M8 12h8M8 16h5'/>",
 'robot': "<rect x='4' y='8' width='16' height='12' rx='2'/><path d='M12 4v4M9 13h.01M15 13h.01M9 17h6'/>",
 'menu': "<path d='M4 7h16M4 12h16M4 17h16'/>",
 'search': "<circle cx='11' cy='11' r='7'/><path d='M20 20l-4-4'/>",
 'lock': "<rect x='5' y='11' width='14' height='10' rx='2'/><path d='M8 11V8a4 4 0 0 1 8 0v3'/>",
 'repeat': "<path d='M17 2l3 3-3 3'/><path d='M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3'/><path d='M20 13v2a4 4 0 0 1-4 4H4'/>",
 'share2': "<circle cx='9' cy='8' r='3.5'/><path d='M2.5 20c.8-3.6 3.4-5.5 6.5-5.5 1.6 0 3 .5 4.1 1.4M19 14v6M16 17h6'/>",
 'more': "<circle cx='5' cy='12' r='1.2'/><circle cx='12' cy='12' r='1.2'/><circle cx='19' cy='12' r='1.2'/>",
 'puzzle': "<path d='M10 3h4v3a2 2 0 1 0 4 0V3h3v7h-3a2 2 0 1 0 0 4h3v7h-7v-3a2 2 0 1 0-4 0v3H3v-7h3a2 2 0 1 0 0-4H3V3z'/>",
}
out = ['.ico{display:inline-block;width:14px;height:14px;background:currentColor;-webkit-mask:var(--m) center/contain no-repeat;mask:var(--m) center/contain no-repeat;flex:none;vertical-align:-2px}', '.ico.big{width:34px;height:34px}']
for k, v in I.items():
    svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>" + v + "</svg>"
    enc = urllib.parse.quote(svg, safe="/:=' .-,")
    out.append('.i-%s{--m:url("data:image/svg+xml,%s")}' % (k, enc))
open('icons.css', 'w').write('\n'.join(out) + '\n')
print(len(out))
