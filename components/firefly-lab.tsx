'use dom';

import { useEffect, useRef } from 'react';

import { FireflyEngine } from '../lib/firefly-engine';
import './nocturne.css';

interface Props {
  glow?: string;
  trails?: boolean;
  defaultCount?: number;
  dom?: import('expo/dom').DOMProps;
}

/* The 1a "instrument rail" layout: a permanent rail of controls on the
   left, the field on the right. Nothing ever covers the field. */
export default function FireflyLab({ glow = '#b5abfc', trails = true, defaultCount = 420 }: Props) {
  const engineRef = useRef<FireflyEngine | null>(null);

  const main = useRef<HTMLCanvasElement>(null);
  const wheel = useRef<HTMLCanvasElement>(null);
  const spark = useRef<HTMLCanvasElement>(null);
  const sync = useRef<HTMLSpanElement>(null);
  const state = useRef<HTMLSpanElement>(null);
  const count = useRef<HTMLInputElement>(null);
  const coupling = useRef<HTMLInputElement>(null);
  const radius = useRef<HTMLInputElement>(null);
  const spread = useRef<HTMLInputElement>(null);
  const countV = useRef<HTMLSpanElement>(null);
  const couplingV = useRef<HTMLSpanElement>(null);
  const radiusV = useRef<HTMLSpanElement>(null);
  const spreadV = useRef<HTMLSpanElement>(null);

  const set = (p: Partial<import('../lib/firefly-engine').FireflyParams>) => {
    engineRef.current?.setParams(p);
  };

  const syncInputs = () => {
    const e = engineRef.current;
    if (!e) return;
    const p = e.p;
    const put = (
      input: React.RefObject<HTMLInputElement | null>,
      label: React.RefObject<HTMLSpanElement | null>,
      value: number,
      text: string
    ) => {
      if (input.current) input.current.value = String(value);
      if (label.current) label.current.textContent = text;
    };
    put(count, countV, p.count, String(p.count));
    put(coupling, couplingV, Math.round(p.coupling * 100), p.coupling.toFixed(2));
    put(radius, radiusV, p.radius, p.radius + ' px');
    put(spread, spreadV, Math.round(p.spread * 100), Math.round(p.spread * 100) + '%');
  };

  const applyPreset = (name: 'chaos' | 'cascade' | 'islands') => {
    engineRef.current?.preset(name);
    syncInputs();
  };

  useEffect(() => {
    if (!main.current) return;
    const engine = new FireflyEngine(main.current, {
      glow,
      trails,
      bg: '#0e0f19',
      onTick: (val, label) => {
        if (sync.current) sync.current.textContent = val.toFixed(2);
        if (state.current) state.current.textContent = label;
      },
    });
    engine.setAux(wheel.current, spark.current);
    engine.setParams({ count: defaultCount, coupling: 0.16, radius: 150, spread: 0.08, movement: false });
    engineRef.current = engine;
    syncInputs();
    return () => {
      engineRef.current = null;
      engine.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setGlow(glow);
  }, [glow]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.trails = trails;
  }, [trails]);

  return (
    <div className="lab">
      <aside className="rail">
        <h1 className="rail-title">
          Fireflies learn
          <br />
          to agree
        </h1>
        <p className="rail-intro">
          A few hundred, blinking on their own clocks. No leader, nobody keeping time. Each one just
          pushes its rhythm forward a little whenever it catches a neighbour flashing, and that
          turns out to be enough.
        </p>

        <hr className="hr" />

        <div className="kicker">Agreement</div>
        <div className="sync-row">
          <span ref={sync} className="sync-value">
            0.00
          </span>
          <span ref={state} className="sync-state">
            scattered
          </span>
        </div>
        <canvas ref={spark} className="spark" />
        <div className="caption">0 is everyone for themselves · 1 is a single heartbeat</div>

        <hr className="hr" />

        <div className="controls">
          <div className="control">
            <div className="control-head">
              <span className="control-name">How many</span>
              <span ref={countV} className="control-value">
                420
              </span>
            </div>
            <input
              ref={count}
              type="range"
              min={50}
              max={1200}
              step={10}
              defaultValue={420}
              aria-label="How many fireflies"
              onInput={(e) => {
                const v = (e.target as HTMLInputElement).value;
                if (countV.current) countV.current.textContent = v;
                set({ count: +v });
              }}
            />
          </div>
          <div className="control">
            <div className="control-head">
              <span className="control-name">Size of the nudge</span>
              <span ref={couplingV} className="control-value">
                0.16
              </span>
            </div>
            <input
              ref={coupling}
              type="range"
              min={0}
              max={40}
              step={1}
              defaultValue={16}
              aria-label="Size of the nudge"
              onInput={(e) => {
                const v = +(e.target as HTMLInputElement).value;
                if (couplingV.current) couplingV.current.textContent = (v / 100).toFixed(2);
                set({ coupling: v / 100 });
              }}
            />
          </div>
          <div className="control">
            <div className="control-head">
              <span className="control-name">How far one can see</span>
              <span ref={radiusV} className="control-value">
                150 px
              </span>
            </div>
            <input
              ref={radius}
              type="range"
              min={30}
              max={300}
              step={5}
              defaultValue={150}
              aria-label="How far one can see"
              onInput={(e) => {
                const v = (e.target as HTMLInputElement).value;
                if (radiusV.current) radiusV.current.textContent = v + ' px';
                set({ radius: +v });
              }}
            />
          </div>
          <div className="control">
            <div className="control-head">
              <span className="control-name">Spread of natural rhythms</span>
              <span ref={spreadV} className="control-value">
                8%
              </span>
            </div>
            <input
              ref={spread}
              type="range"
              min={0}
              max={40}
              step={1}
              defaultValue={8}
              aria-label="Spread of natural rhythms"
              onInput={(e) => {
                const v = +(e.target as HTMLInputElement).value;
                if (spreadV.current) spreadV.current.textContent = v + '%';
                set({ spread: v / 100 });
              }}
            />
          </div>
          <div className="control-row">
            <span className="control-name">The swarm</span>
            <div className="seg">
              <label className="seg-opt">
                <input
                  type="radio"
                  name="movement"
                  defaultChecked
                  onChange={() => set({ movement: false })}
                />
                Still
              </label>
              <label className="seg-opt">
                <input type="radio" name="movement" onChange={() => set({ movement: true })} />
                Drifting
              </label>
            </div>
          </div>
        </div>

        <hr className="hr" />

        <div className="situations">
          <span className="kicker-muted">Try a situation</span>
          <div className="seg" style={{ alignSelf: 'flex-start' }}>
            <label className="seg-opt">
              <input type="radio" name="preset" onChange={() => applyPreset('chaos')} />
              Chaos
            </label>
            <label className="seg-opt">
              <input type="radio" name="preset" onChange={() => applyPreset('cascade')} />
              Cascade
            </label>
            <label className="seg-opt">
              <input type="radio" name="preset" onChange={() => applyPreset('islands')} />
              Islands
            </label>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ alignSelf: 'flex-start', whiteSpace: 'nowrap' }}
            onClick={() => engineRef.current?.rescatter()}
          >
            Scatter them again
          </button>
        </div>

        <div className="rail-footer">
          <div className="attribution">
            After Mirollo &amp; Strogatz,{' '}
            <em>Synchronization of pulse-coupled biological oscillators</em>, 1990.
          </div>
          <a href="https://github.com/kadikraman/Fireflies">Source on GitHub ↗</a>
        </div>
      </aside>

      <div className="field">
        <canvas ref={main} className="field-canvas" />
        <div className="field-overlay">
          <p className="field-rule">
            The rule, in full:{' '}
            <strong>see a flash, push your own clock a little further along.</strong> Nobody is told
            the tempo. They arrive at one.
          </p>
          <span className="field-hint">
            Hover a firefly to see who it can see
            <br />
            Click to make one flash
          </span>
        </div>
        <div className="wheel-card">
          <canvas ref={wheel} className="wheel" />
          <span className="wheel-label">Place in the cycle</span>
        </div>
      </div>
    </div>
  );
}
