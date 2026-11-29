import { X } from 'lucide-react';

interface ReferenceModalProps {
  open: boolean;
  onClose: () => void;
}

export function ReferenceModal({ open, onClose }: ReferenceModalProps) {
  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ref-modal-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 id="ref-modal-title">Visual Character Reference</h3>
            <p className="modal-subtitle">
              <code>references/character-reference.png</code> — Procedural Three.js model matched to Convenience Kid
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close reference viewer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <img
            src="./references/character-reference.png"
            alt="Convenience Kid stylized 3D character turnaround reference sheet"
            className="reference-image"
          />
          <div className="reference-notes">
            <h4>Implemented Procedural 3D Components</h4>
            <ul>
              <li>Oversized sculpted head, matte terracotta-brown skin &amp; subtle nose</li>
              <li>Beveled matte-black buzz-cut hair cap with straight forehead &amp; ear contour</li>
              <li>Minimalist glossy dark eyes, thick articulated eyebrows &amp; morphable 3D mouth</li>
              <li>Sculpted ears with double faceted white hexagonal stud earrings on each lobe</li>
              <li>Vibrant orange T-shirt with black ribbed sleeve cuffs &amp; cream long undersleeves</li>
              <li>Wide-leg matte black streetwear pants &amp; orange/white laced sneakers</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
