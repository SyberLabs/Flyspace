// Plain elbow wires: out of the source's right edge, across, into the
// target's left edge. Wires may cross blocks and each other; that is fine.

export interface Point {
    x: number;
    y: number;
}

interface Box {
    x: number;
    y: number;
    width: number;
    height: number;
}

const OUTSET = 16;
const STUB = 10;
const CORNER = 6;

const fmt = (n: number) => (Math.round(n * 100) / 100).toString();

/** Orthogonal points from one block's output port to another's input port. */
export function elbow(source: Box, target: Box): Point[] {
    const a = { x: source.x + source.width + OUTSET, y: source.y + source.height / 2 };
    const b = { x: target.x - OUTSET, y: target.y + target.height / 2 };
    if (b.x - a.x >= 2 * STUB) {
        const mx = (a.x + b.x) / 2;
        return [a, { x: mx, y: a.y }, { x: mx, y: b.y }, b];
    }
    // Target is behind the source: loop under both blocks.
    const below = Math.max(source.y + source.height, target.y + target.height) + OUTSET + STUB;
    const ax = a.x + STUB;
    const bx = b.x - STUB;
    return [a, { x: ax, y: a.y }, { x: ax, y: below }, { x: bx, y: below }, { x: bx, y: b.y }, b];
}

function dist(a: Point, b: Point): number {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/** SVG path for an orthogonal polyline with small rounded corners. */
export function polylineToPath(points: Point[]): string {
    if (points.length === 0) return '';
    let d = `M ${fmt(points[0].x)} ${fmt(points[0].y)}`;
    for (let i = 1; i < points.length - 1; i++) {
        const [p, c, n] = [points[i - 1], points[i], points[i + 1]];
        const r = Math.min(CORNER, dist(p, c) / 2, dist(c, n) / 2);
        const inX = Math.sign(c.x - p.x) * r;
        const inY = Math.sign(c.y - p.y) * r;
        const outX = Math.sign(n.x - c.x) * r;
        const outY = Math.sign(n.y - c.y) * r;
        d += ` L ${fmt(c.x - inX)} ${fmt(c.y - inY)} Q ${fmt(c.x)} ${fmt(c.y)} ${fmt(c.x + outX)} ${fmt(c.y + outY)}`;
    }
    const last = points[points.length - 1];
    return `${d} L ${fmt(last.x)} ${fmt(last.y)}`;
}

/** The point halfway along a polyline, for labels. */
export function midpoint(points: Point[]): Point {
    const total = points.slice(1).reduce((sum, p, i) => sum + dist(points[i], p), 0);
    let left = total / 2;
    for (let i = 0; i + 1 < points.length; i++) {
        const len = dist(points[i], points[i + 1]);
        if (left <= len) {
            const t = len === 0 ? 0 : left / len;
            return { x: points[i].x + (points[i + 1].x - points[i].x) * t, y: points[i].y + (points[i + 1].y - points[i].y) * t };
        }
        left -= len;
    }
    return points[points.length - 1] ?? { x: 0, y: 0 };
}
