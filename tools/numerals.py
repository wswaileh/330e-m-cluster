"""The 330e cluster's own numerals: drawn here as polygons, after the look of the figures in a photo of an M3's cluster
(BMW's typeface itself is not free to use, and nothing of it is in here). Hard and square: straight cuts for corners,
rectangular counters, uprights heavier than the bars. bake_fonts.py rasterizes them.

glyph(ch, w, v, h, c) -> (width, [outlines], [holes]) on a height of 100, y down: w a digit's width, v and h the
weight of uprights and bars, c the corner cut."""


def glyph(ch, w, v, h, c):
    a, b = (100 - h) / 2, (100 + h) / 2          # the middle bar
    box = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    cut = lambda x0, y0, x1, y1: [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)]
    turn = lambda p: [(w - x, 100 - y) for x, y in p]
    nick = c * 0.55                               # the waist of the 3 and the 8
    five = [(0, 0), (w - 3, 0), (w - 3, h), (v, h), (v, a), (w - c, a), (w, a + c), (w, 100 - c), (w - c, 100), (0, 100), (0, 100 - h), (w - v, 100 - h), (w - v, b), (0, b)]
    six = [(c, 0), (w - 3, 0), (w - 3, h), (v, h), (v, a), (w - c, a), (w, a + c), (w, 100 - c), (w - c, 100), (c, 100), (0, 100 - c), (0, c)]
    low = box(v, b, w - v, 100 - h)
    if ch == '0': return w, [cut(0, 0, w, 100)], [box(v, h, w - v, 100 - h)]
    if ch == '1':
        n = w * 0.62
        return n, [[(0, 4), (5, 0), (n, 0), (n, 100), (n - v, 100), (n - v, h), (0, h)]], []
    if ch == '2': return w, [[(3, 0), (w - c, 0), (w, c), (w, b - c), (w - c, b), (v, b), (v, 100 - h), (w, 100 - h), (w, 100), (0, 100), (0, a + c), (c, a), (w - v, a), (w - v, h), (3, h)]], []
    if ch == '3': return w, [[(2, 0), (w - c, 0), (w, c), (w, 50 - nick), (w - nick, 50), (w, 50 + nick), (w, 100 - c), (w - c, 100), (0, 100), (0, 100 - h), (w - v, 100 - h), (w - v, b), (w * 0.24, b), (w * 0.24, a), (w - v, a), (w - v, h), (2, h)]], []
    if ch == '4':
        n = w * 1.12
        x0, x1 = n * 0.92 - v, n * 0.92
        return n, [[(n * 0.44, 0), (x1, 0), (x1, 60), (n, 60), (n, 60 + h), (x1, 60 + h), (x1, 100), (x0, 100), (x0, 60 + h), (0, 60 + h), (0, 50)]], [[(x0, h), (n * 0.44 + v * 0.42, h), (v * 0.92, 60), (x0, 60)]]
    if ch in '5S': return w, [five], []
    if ch == '6': return w, [six], [low]
    if ch == '7': return w, [[(0, 0), (w, 0), (w, h + 6), (w * 0.44 + v * 0.3, 100), (w * 0.44 - v * 0.85, 100), (w - v * 1.12, h), (0, h)]], []
    if ch == '8': return w, [[(c, 0), (w - c, 0), (w, c), (w, 50 - nick), (w - nick, 50), (w, 50 + nick), (w, 100 - c), (w - c, 100), (c, 100), (0, 100 - c), (0, 50 + nick), (nick, 50), (0, 50 - nick), (0, c)]], [box(v, h, w - v, a), low]
    if ch == '9': return w, [turn(six)], [turn(low)]
    if ch == 'D':                                 # its right side cut deep, inside too: next to a digit it must not read as a 0
        k, m = 34, 20
        return w, [[(0, 0), (w - k, 0), (w, k), (w, 100 - k), (w - k, 100), (0, 100)]], [[(v * 0.9, h), (w - v - m * 0.55, h), (w - v * 0.95, h + m), (w - v * 0.95, 100 - h - m), (w - v - m * 0.55, 100 - h), (v * 0.9, 100 - h)]]
    if ch in 'PR':
        p = [(0, 0), (w - c, 0), (w, c), (w, 63 - c), (w - c, 63), (v, 63), (v, 100), (0, 100)]
        leg = [[(w * 0.5 - v * 0.25, 60), (w * 0.5 + v * 0.95, 60), (w, 100), (w - v * 1.2, 100)]] if ch == 'R' else []
        return w, [p] + leg, [box(v, h, w - v, 63 - h)]
    if ch == 'N': return w, [box(0, 0, v, 100), box(w - v, 0, w, 100), [(0, 0), (v * 1.05, 0), (w, 100), (w - v * 1.05, 100)]], []
    if ch == 'M':
        n = w * 1.3
        return n, [box(0, 0, v, 100), box(n - v, 0, n, 100), [(0, 0), (v * 1.1, 0), (n / 2, 52), (n - v * 1.1, 0), (n, 0), (n / 2 + v * 0.4, 88), (n / 2 - v * 0.4, 88)]], []
    if ch == 'e':
        t = 24
        return w, [[(c, t), (w - c, t), (w, t + c), (w, 70), (v, 70), (v, 100 - h), (w - 3, 100 - h), (w - 3, 100), (c, 100), (0, 100 - c), (0, t + c)]], [box(v, t + h * 0.85, w - v, 70 - h * 0.75)]
    if ch == '-': return w * 0.6, [box(0, a, w * 0.6, b)], []
    if ch == '%':
        k, s = 40, 15
        return w * 1.25, [cutbox(0, 0, k, 46, c * 0.6), cutbox(w * 1.25 - k, 54, w * 1.25, 100, c * 0.6), [(w * 0.86, 0), (w * 1.06, 0), (w * 0.4, 100), (w * 0.2, 100)]], [box(s, 15, k - s, 31), box(w * 1.25 - k + s, 69, w * 1.25 - s, 85)]
    if ch == '\u00b0': return 40, [cutbox(0, 0, 40, 40, c * 0.6)], [box(14, 14, 26, 26)]
    if ch == 'r':                                 # the pump, its window, base and hose, and the arrow to it
        pump = [(44, 4), (48, 0), (84, 0), (88, 4), (88, 92), (92, 92), (92, 100), (38, 100), (38, 92), (44, 92), (44, 70), (56, 58), (44, 46)]
        hose = [(92, 12), (98, 8), (118, 32), (120, 38), (120, 82), (115, 92), (105, 92), (100, 82), (100, 62), (96, 56), (88, 56), (88, 48), (99, 48), (107, 57), (107, 80), (110, 84), (113, 80), (113, 48), (106, 44), (104, 28)]
        arrow = [(0, 50), (22, 50), (22, 38), (46, 58), (22, 78), (22, 66), (0, 66)]
        return 122, [pump, hose, arrow], [box(53, 10, 79, 38)]
    raise ValueError(ch)


def cutbox(x0, y0, x1, y1, c):
    return [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)]
