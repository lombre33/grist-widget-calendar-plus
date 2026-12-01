import os, sys
H = os.path.dirname(os.path.abspath(__file__))
r = lambda f: open(os.path.join(H, f), encoding='utf-8').read()
head = r('head.html').replace('<title>Calendar+ · prototype complet (agenda PUI)</title>', '<title>Calendar+ · prototype v4</title>')
head = head.replace('</style>\n</helmet>', r('icons.css') + r('more.css') + r('v4.css') + r('v41.css') + '</style>\n</helmet>')
js = r('data.js') + r('js1.js') + r('js2.js') + r('js3.js') + r('js4.js') + r('js5.js') + r('js6.js') + r('js7.js')
MID = '      </div>\n    </div>\n  </div>\n\n'
body = ''.join(r(f + '.html') for f in ['part_top', 'part_month', 'part_listv', 'part_team', 'part_slots', 'part_progbil']) + MID + ''.join(r(f + '.html') for f in ['part_over', 'part_pop', 'part_drawer', 'part_modals', 'part_toast', 'part_demo'])
open(os.path.join(H, 'body.html'), 'w', encoding='utf-8').write(body)
out = head + body + "</x-dc>\n<script type=\"text/x-dc\" data-dc-script data-props='{\"$preview\":{\"width\":1280,\"height\":820}}'>\n" + js + "</script>\n</body>\n</html>\n"
dst = sys.argv[1] if len(sys.argv) > 1 else os.path.join(H, 'ProtoV4.dc.html')
open(dst, 'w', encoding='utf-8').write(out)
open(os.path.join(H, 'c.js'), 'w', encoding='utf-8').write('class DCLogic{ setState(){} }\n' + js)
print(dst, len(out))
