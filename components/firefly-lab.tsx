'use dom';

import { useEffect, useRef, useState } from 'react';

import { FireflyEngine, type FireflyParams } from '../lib/firefly-engine';
import './nocturne.css';

interface Props {
  glow?: string;
  trails?: boolean;
  defaultCount?: number;
  dom?: import('expo/dom').DOMProps;
}

const MOBILE_QUERY = '(max-width: 760px)';

function useIsMobile(): boolean {
  /* Starts false so the first client render matches the statically rendered
     HTML (which has no viewport); the effect corrects it right after mount. */
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const onChange = () => setMobile(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return mobile;
}

/*
 * Two homes for the same instruments:
 * - 1a "instrument rail" on wide screens: a permanent rail of controls on
 *   the left, the field on the right. Nothing ever covers the field.
 * - 2a "mobile field" on narrow screens: the field on top, the rail folded
 *   into a sheet you scroll. Every control is a thumb-sized row.
 */
export default function FireflyLab({ glow = '#b5abfc', trails = true, defaultCount = 420 }: Props) {
  const isMobile = useIsMobile();
  /* The mobile sheet starts collapsed so the field gets most of the screen. */
  const [sheetOpen, setSheetOpen] = useState(false);

  const engineRef = useRef<FireflyEngine | null>(null);
  const lastParams = useRef<FireflyParams | null>(null);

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
  const mvStill = useRef<HTMLInputElement>(null);
  const mvDrift = useRef<HTMLInputElement>(null);

  const set = (p: Partial<FireflyParams>) => {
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
    if (mvStill.current) mvStill.current.checked = !p.movement;
    if (mvDrift.current) mvDrift.current.checked = p.movement;
  };

  const applyPreset = (name: 'chaos' | 'cascade' | 'islands') => {
    engineRef.current?.preset(name);
    syncInputs();
  };

  /* The layouts have separate canvases, so switching layouts rebuilds the
     engine on the new canvas. Params carry over; the swarm rescatters. */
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
    engine.setParams(
      lastParams.current ?? {
        count: defaultCount,
        coupling: 0.16,
        radius: 150,
        /* zero spread: identical clocks, so the swarm can reach full agreement */
        spread: 0,
        movement: true,
      }
    );
    engineRef.current = engine;
    syncInputs();
    return () => {
      lastParams.current = { ...engine.p };
      engineRef.current = null;
      engine.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile]);

  useEffect(() => {
    engineRef.current?.setGlow(glow);
  }, [glow]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.trails = trails;
  }, [trails]);

  const sliders = (
    <>
      <div className={'control' + (isMobile ? ' control-lg' : '')}>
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
      <div className={'control' + (isMobile ? ' control-lg' : '')}>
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
      <div className={'control' + (isMobile ? ' control-lg' : '')}>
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
      <div className={'control' + (isMobile ? ' control-lg' : '')}>
        <div className="control-head">
          <span className="control-name">Spread of natural rhythms</span>
          <span ref={spreadV} className="control-value">
            0%
          </span>
        </div>
        <input
          ref={spread}
          type="range"
          min={0}
          max={40}
          step={1}
          defaultValue={0}
          aria-label="Spread of natural rhythms"
          onInput={(e) => {
            const v = +(e.target as HTMLInputElement).value;
            if (spreadV.current) spreadV.current.textContent = v + '%';
            set({ spread: v / 100 });
          }}
        />
      </div>
    </>
  );

  const swarmSeg = (
    <div className="seg">
      <label className={'seg-opt' + (isMobile ? ' seg-opt-lg' : '')}>
        <input ref={mvStill} type="radio" name="movement" onChange={() => set({ movement: false })} />
        Still
      </label>
      <label className={'seg-opt' + (isMobile ? ' seg-opt-lg' : '')}>
        <input
          ref={mvDrift}
          type="radio"
          name="movement"
          defaultChecked
          onChange={() => set({ movement: true })}
        />
        Drifting
      </label>
    </div>
  );

  const presetSeg = (
    <div className={'seg' + (isMobile ? ' seg-full' : '')} style={isMobile ? undefined : { alignSelf: 'flex-start' }}>
      <label
        className={'seg-opt' + (isMobile ? ' seg-opt-center' : '')}
        title="Tiny nudges, short sight, and wildly different natural rhythms. The swarm never settles."
      >
        <input type="radio" name="preset" onChange={() => applyPreset('chaos')} />
        Chaos
      </label>
      <label
        className={'seg-opt' + (isMobile ? ' seg-opt-center' : '')}
        title="Strong nudges and long sight. One flash sweeps the whole field, and sync arrives fast."
      >
        <input type="radio" name="preset" onChange={() => applyPreset('cascade')} />
        Cascade
      </label>
      <label
        className={'seg-opt' + (isMobile ? ' seg-opt-center' : '')}
        title="Strong nudges but short sight. Neighbourhoods sync into separate pockets, each with its own beat."
      >
        <input type="radio" name="preset" onChange={() => applyPreset('islands')} />
        Islands
      </label>
    </div>
  );

  const attribution = (
    <>
      <div className="attribution">
        After Mirollo &amp; Strogatz,{' '}
        <a href="https://doi.org/10.1137/0150098" target="_blank" rel="noopener noreferrer">
          <em>Synchronization of pulse-coupled biological oscillators</em>
        </a>
        , 1990.
      </div>
      <a href="https://github.com/kadikraman/fireflies" target="_blank" rel="noopener noreferrer">
        Source on GitHub ↗
      </a>
    </>
  );

  if (isMobile) {
    return (
      <div className="mobile">
        <div className="m-field">
          <canvas ref={main} className="m-canvas" />
          <div className="m-top">
            <div className="kicker-muted">Firefly synchronisation</div>
            <p className="m-hint">
              Tap the field to make one flash. Touch and hold to see who a firefly can see.
            </p>
          </div>
          <div className="m-readout">
            <div className="m-readout-main">
              <div className="kicker">Agreement</div>
              <div className="sync-row">
                <span ref={sync} className="sync-value m-sync">
                  0.00
                </span>
                <span ref={state} className="sync-state">
                  scattered
                </span>
              </div>
              <canvas ref={spark} className="m-spark" />
            </div>
            <div className="m-wheel-wrap">
              <canvas ref={wheel} className="m-wheel" />
              <span className="m-wheel-label">In the cycle</span>
            </div>
          </div>
        </div>

        <div className={'m-sheet' + (sheetOpen ? ' open' : '')}>
          <button
            type="button"
            className="m-sheet-header"
            aria-expanded={sheetOpen}
            aria-label={sheetOpen ? 'Collapse the instruments' : 'Expand the instruments'}
            onClick={() => setSheetOpen((open) => !open)}
          >
            <span className="m-grabber" />
            <span className="m-header-row">
              <span className="m-title">Fireflies learn to agree</span>
              <span className={'m-chev' + (sheetOpen ? '' : ' up')}>▾</span>
            </span>
          </button>

          <div className="m-sheet-body">
            <p className="rail-intro">
              A few hundred, blinking on their own clocks. No leader, nobody keeping time. Each one
              just pushes its rhythm forward a little whenever it catches a neighbour flashing,{' '}
              <span style={{ color: 'var(--color-accent-300)' }}>
                and that turns out to be enough.
              </span>
            </p>

            <hr className="hr" style={{ margin: '20px 0 4px' }} />

            <div style={{ display: 'flex', flexDirection: 'column' }}>{sliders}</div>

            <div className="control-row m-swarm-row">
              <span className="control-name" style={{ fontSize: 13 }}>
                The swarm
              </span>
              {swarmSeg}
            </div>

            <hr className="hr" style={{ margin: '12px 0 18px' }} />

            <div className="situations" style={{ gap: 12 }}>
              <span className="kicker-muted">Try a situation</span>
              {presetSeg}
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => engineRef.current?.rescatter()}
              >
                Scatter them again
              </button>
            </div>

            <div className="m-footer">{attribution}</div>
          </div>
        </div>
      </div>
    );
  }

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
          {sliders}
          <div className="control-row">
            <span className="control-name">The swarm</span>
            {swarmSeg}
          </div>
        </div>

        <hr className="hr" />

        <div className="situations">
          <span className="kicker-muted">Try a situation</span>
          {presetSeg}
          <button
            type="button"
            className="btn btn-secondary"
            style={{ alignSelf: 'flex-start', whiteSpace: 'nowrap' }}
            onClick={() => engineRef.current?.rescatter()}
          >
            Scatter them again
          </button>
        </div>

        <div className="rail-footer">{attribution}</div>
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
