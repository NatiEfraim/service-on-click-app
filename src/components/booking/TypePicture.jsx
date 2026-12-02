'use client';

import { Icon } from '@/components/ui/Icon';
import { domainIconSrc } from '@/lib/labels';
import { hasTypeIcon, TypeIcon } from './TypeIcon';
import { CategoryArtwork, hasCategoryArtwork } from './CategoryArtwork';

export function TypePicture({ typeId, src, size, className = '', playOn = 'hover' }) {
  const url = src ?? (typeId != null ? domainIconSrc(typeId) : null);
  const isEquipmentIcon = url === '/icons/domains/3.svg' || url === '/icons/domains/4.svg';
  const pictureClass = isEquipmentIcon ? className : `type-picture ${className}`.trim();
  if (url && hasCategoryArtwork(url)) return <CategoryArtwork src={url} size={size} className={pictureClass} playOn={playOn} />;
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element -- static svg
    return <img className={pictureClass} src={url} alt="" width={size} height={size} />;
  }
  if (typeId != null && hasTypeIcon(typeId)) return <TypeIcon bookingTypeId={typeId} size={size} className={pictureClass} />;
  return <Icon name="layers" className={pictureClass} />;
}
