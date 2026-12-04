import React from 'react';
import { X, Shield, Sparkles, Swords, Crown } from 'lucide-react';

export default function RulesModal({ onClose, cowrieCount = 6 }) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(8, 4, 12, 0.78)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={onClose}
    >
      <div
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: '680px',
          maxHeight: '88vh',
          overflowY: 'auto',
          borderRadius: '20px',
          padding: '24px 28px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div>
            <h2 className="font-display" style={{ fontSize: '22px', color: '#ffd97d', letterSpacing: '0.5px' }}>
              Pachisi Rules • పచ్చిసి నియమాలు
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
              The Royal Indian Cross-and-Circle Board Game
            </p>
          </div>
          <button
            className="ghost-btn"
            onClick={onClose}
            style={{ borderRadius: '10px', padding: '8px', display: 'flex' }}
            aria-label="Close rules"
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'grid', gap: '14px', fontSize: '14px', lineHeight: 1.55 }}>
          <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '12px', padding: '14px' }}>
            <h3 style={{ color: '#ffd97d', fontSize: '15px', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Sparkles size={16} /> Cowrie Shells (గవ్వలు) Scoring — {cowrieCount} Shells
            </h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '10px' }}>
              Count how many cowrie shells land <strong>mouth-up (open slit facing up)</strong>:
            </p>
            {cowrieCount === 6 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
                <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'rgba(245,196,81,0.14)', border: '1px solid rgba(245,196,81,0.35)' }}>
                  <strong>0 Mouth-Up → 25</strong><br />
                  <span style={{ fontSize: '12px', color: '#ffd97d' }}>Pachisi! + Bonus Throw</span>
                </div>
                <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'rgba(245,196,81,0.14)', border: '1px solid rgba(245,196,81,0.35)' }}>
                  <strong>1 Mouth-Up → 10</strong><br />
                  <span style={{ fontSize: '12px', color: '#ffd97d' }}>Dasa! + Bonus Throw</span>
                </div>
                <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'rgba(245,196,81,0.14)', border: '1px solid rgba(245,196,81,0.35)' }}>
                  <strong>6 Mouth-Up → 6</strong><br />
                  <span style={{ fontSize: '12px', color: '#ffd97d' }}>Chhah! + Bonus Throw</span>
                </div>
                <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'rgba(255,255,255,0.05)' }}>
                  <strong>2, 3, 4, 5 Up → 2, 3, 4, 5</strong><br />
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Standard move</span>
                </div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '8px' }}>
                <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'rgba(245,196,81,0.14)' }}>
                  <strong>0 Up → 7 (Saat!)</strong> + Bonus
                </div>
                <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'rgba(245,196,81,0.14)' }}>
                  <strong>1 Up → 10 (Dasa!)</strong> + Bonus
                </div>
                <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'rgba(245,196,81,0.14)' }}>
                  <strong>5 Up → 25 (Pachisi!)</strong> + Bonus
                </div>
                <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'rgba(245,196,81,0.14)' }}>
                  <strong>6 Up → 30 (Tees!)</strong> + Bonus
                </div>
                <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'rgba(245,196,81,0.14)' }}>
                  <strong>7 Up → 12 (Baara!)</strong> + Bonus
                </div>
                <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'rgba(255,255,255,0.05)' }}>
                  <strong>2, 3, 4 Up → 2, 3, 4</strong>
                </div>
              </div>
            )}
          </div>

          <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '12px', padding: '14px' }}>
            <h3 style={{ color: '#ffd97d', fontSize: '15px', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Crown size={16} /> Movement Path (గోట్ల కదలిక)
            </h3>
            <ul style={{ paddingLeft: '18px', color: 'var(--text-muted)', display: 'grid', gap: '5px' }}>
              <li>Each player has <strong>4 pawns (గోట్లు)</strong> starting in the central <strong>Charkoni</strong>.</li>
              <li>Your pawn enters down your own arm&apos;s <strong>center column</strong>, circles <strong>counter-clockwise</strong> around all 4 arms, and returns back up your own center column into the Charkoni.</li>
              <li><strong>Grace Throws (25, 10, 6)</strong> grant a bonus throw (up to 3 consecutive) and allow bringing additional pawns onto the board.</li>
              <li>An <strong>exact throw</strong> is required to enter Charkoni Home (step 84).</li>
            </ul>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
            <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '12px', padding: '14px' }}>
              <h3 style={{ color: '#ff7b88', fontSize: '15px', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Swords size={16} /> Capturing (కాయలను చంపడం)
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
                Land on an opponent&apos;s single pawn on a normal square to send it back to their Charkoni and earn <strong>+1 Bonus Throw</strong>!
              </p>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '12px', padding: '14px' }}>
              <h3 style={{ color: '#5ce09e', fontSize: '15px', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Shield size={16} /> Charkhas & Jodi Safety
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
                The 12 cross-marked <strong>Charkha</strong> squares are safe havens where no pawn can be captured. Stacking 2+ of your own pawns forms a protected <strong>Jodi</strong>!
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
