import { useState } from 'react';
import { verifyPin } from '../core/pin';
import { unlockApp, useApp } from '../store';
import { Icon } from '../ui/icons';

export default function LockScreen() {
  const state = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  async function press(digit: string) {
    if (pin.length >= 6) return;
    const next = pin + digit;
    setPin(next);
    setError('');
    if (next.length === 4) {
      const ok = await verifyPin(next, state.settings.pinSalt ?? '', state.settings.pinHash ?? '');
      if (ok) {
        unlockApp();
      } else {
        setError('الرقم غلط. جرّب تاني.');
        setPin('');
      }
    }
  }

  return (
    <div className="app-shell">
      <div className="app-frame">
        <div className="lock-screen">
          <div className="empty-icon" style={{ width: 72, height: 72 }}>
            <Icon name="lock" size={30} />
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 700 }}>دفترك مقفول</div>
            <div className="tiny muted" style={{ marginTop: 4 }}>اكتب الرقم السري</div>
          </div>

          <div className="lock-dots">
            {[0, 1, 2, 3].map((index) => (
              <span key={index} className={`lock-dot ${index < pin.length ? 'is-filled' : ''}`} />
            ))}
          </div>
          <div className="lock-error">{error}</div>

          <div className="keypad" style={{ width: '100%', maxWidth: 320 }}>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button key={digit} type="button" onClick={() => void press(digit)}>{digit}</button>
            ))}
            <button type="button" className="key-action" onClick={() => setPin('')}>مسح</button>
            <button type="button" onClick={() => void press('0')}>0</button>
            <button type="button" className="key-action" onClick={() => setPin((p) => p.slice(0, -1))}>
              <Icon name="close" size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
