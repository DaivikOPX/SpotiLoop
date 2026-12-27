const test = require('node:test');
const assert = require('node:assert/strict');
const { createTransitionEngine } = require('./spotiloop.js');

function setup() {
    let track = { uri: 'A', key: 'A-1', supported: true, playing: true,
        progress: 0, duration: 10000, repeatOne: false };
    const markers = { A: { start: null, end: 8000 }, B: { start: 1200, end: 9000 } };
    const calls = [];
    const errors = [];
    const engine = createTransitionEngine({
        snapshot: () => track,
        readMarkers: uri => markers[uri] || { start: null, end: null },
        seek: value => calls.push(['seek', value]),
        next: () => calls.push(['next']),
        onError: error => errors.push(error),
    });
    const update = values => { track = { ...track, ...values }; engine.tick(); };
    return { engine, update, markers, calls, errors, loseTrack: () => { track = null; engine.tick(); } };
}

test('opt-in: no commands until enabled; early end triggers exactly once', () => {
    const t = setup();
    t.update({ progress: 8300 });
    assert.deepEqual(t.calls, []);
    t.engine.setEnabled(true);
    t.update({ progress: 7000 });
    t.update({ progress: 8000 });
    t.update({ progress: 8200 });
    assert.deepEqual(t.calls, [['next']]);
});

test('advance through the existing queue, trim the newly playing track once', () => {
    const t = setup();
    t.engine.setEnabled(true);
    t.update({ progress: 7500 });
    t.update({ progress: 8000 });
    t.update({ uri: 'B', key: 'B-1', progress: 0 });
    t.update({ progress: 100 });
    t.update({ progress: 1200 });
    t.update({ progress: 9000 });
    assert.deepEqual(t.calls, [['next'], ['seek', 1200], ['next']]);
});

test('natural/manual track changes apply start marker without rewinding past it', () => {
    const t = setup();
    t.engine.setEnabled(true);
    t.update({ uri: 'B', key: 'B-1', progress: 1800 });
    assert.deepEqual(t.calls, []);
    t.update({ uri: 'A', key: 'A-2', progress: 10 });
    t.update({ uri: 'B', key: 'B-2', progress: 10 });
    assert.deepEqual(t.calls, [['seek', 1200]]);
});

test('paused entry waits for resume, paused end cannot trigger next', () => {
    const t = setup();
    t.engine.setEnabled(true);
    t.update({ progress: 7000 });
    t.update({ playing: false, progress: 8000 });
    assert.deepEqual(t.calls, []);
    t.update({ uri: 'B', key: 'B-1', progress: 0 });
    assert.deepEqual(t.calls, []);
    t.update({ playing: true });
    assert.deepEqual(t.calls, [['seek', 1200]]);
});

test('new occurrence of same URI uses its own latch when a queue UID is available', () => {
    const t = setup();
    t.engine.setEnabled(true);
    t.update({ progress: 7000 });
    t.update({ progress: 8000 });
    t.update({ key: 'A-2', progress: 0 });
    t.update({ progress: 8100 });
    assert.deepEqual(t.calls, [['next'], ['next']]);
});

test('ignores unmarked, unsupported, malformed, and repeat-one tracks', () => {
    const t = setup();
    t.engine.setEnabled(true);
    t.update({ uri: 'C', key: 'C-1', progress: 0 });
    t.update({ progress: 9999 });
    t.update({ uri: 'B', key: 'B-1', supported: false, progress: 0 });
    t.update({ supported: true, uri: 'A', key: 'A-2', repeatOne: true, progress: 0 });
    t.update({ progress: 9000 });
    t.markers.B = { start: 5000, end: 3000 };
    t.update({ uri: 'B', key: 'B-2', repeatOne: false, progress: 0 });
    t.update({ progress: 4000 });
    assert.deepEqual(t.calls, []);
});

test('stale progress, marker edits behind playhead, and natural-end marker do not skip', () => {
    const t = setup();
    t.engine.setEnabled(true);
    t.update({ progress: 7000 });
    t.markers.A.end = 6000;
    t.update({ progress: 7500 });
    t.update({ uri: 'B', key: 'B-1', progress: 9500 });
    t.update({ progress: 9600 });
    t.markers.B.end = 10000;
    t.update({ progress: 10000 });
    assert.deepEqual(t.calls, []);
});

test('missing state does not rearm next; disabling cancels entry behavior', () => {
    const t = setup();
    t.engine.setEnabled(true);
    t.update({ progress: 7000 });
    t.update({ progress: 8000 });
    t.loseTrack();
    t.update({ uri: 'A', key: 'A-1', duration: 10000, playing: true, supported: true, progress: 8500 });
    t.engine.setEnabled(false);
    t.update({ uri: 'B', key: 'B-1', progress: 0 });
    assert.deepEqual(t.calls, [['next']]);
});

test('failed next command is reported, not retried against stale state', async () => {
    const track = { uri: 'A', key: '1', supported: true, playing: true,
        progress: 0, duration: 10000 };
    let attempts = 0;
    const errors = [];
    const engine = createTransitionEngine({
        snapshot: () => track, readMarkers: () => ({ start: null, end: 8000 }),
        seek: () => {}, next: () => { attempts++; return Promise.reject(new Error('unavailable')); },
        onError: error => errors.push(error.message),
    });
    engine.setEnabled(true);
    engine.tick();
    track.progress = 8000;
    engine.tick();
    engine.tick();
    await Promise.resolve();
    assert.equal(attempts, 1);
    assert.deepEqual(errors, ['unavailable']);
});
