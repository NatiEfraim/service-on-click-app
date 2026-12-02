import { domainColor } from '@/lib/labels';
import { TypePicture } from './TypePicture';

export function DomainBadge({ bookingTypeId, size, src }) {
  return (
    <span className={`dom${size === 'sm' ? ' sm' : ''}`} style={{ '--dc': domainColor(bookingTypeId) }}>
      <TypePicture typeId={bookingTypeId} src={src} />
    </span>
  );
}

export function DomainIcon({ bookingTypeId, playOn = 'hover' }) {
  return <TypePicture typeId={bookingTypeId} size={18} className="dico" playOn={playOn} />;
}
