import React from 'react';
import { X } from 'lucide-react';
import { BackendMediaAssetDetailDto } from '../../../services/mediaApi';
import { AdminUserSession } from '../../../types/admin';
import { MediaLibraryPanel } from '../MediaLibraryPanel';

interface MediaPickerModalProps {
  open: boolean;
  session: AdminUserSession;
  title?: string;
  multiple?: boolean;
  initialSelectedIds?: string[];
  onClose: () => void;
  onSelect?: (asset: BackendMediaAssetDetailDto) => void;
  onSelectMultiple?: (assets: BackendMediaAssetDetailDto[]) => void;
}

export const MediaPickerModal: React.FC<MediaPickerModalProps> = ({
  open,
  session,
  title = 'Merkezi Medya Kütüphanesinden Seç',
  multiple = false,
  initialSelectedIds = [],
  onClose,
  onSelect,
  onSelectMultiple,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] bg-black/45 flex items-center justify-center p-4">
      <div className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-[8px] w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-4 py-3 bg-[#FFFFFF] border-b border-[#E2E8F0] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#0F172A]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-[8px] text-[#475569] hover:bg-[#F1F5F9]"
            aria-label="Medya seçiciyi kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto">
          <MediaLibraryPanel
            session={session}
            selectionMode
            multiple={multiple}
            initialSelectedIds={initialSelectedIds}
            onSelectAsset={(asset) => {
              onSelect?.(asset);
              onClose();
            }}
            onSelectMultiple={(assets) => {
              onSelectMultiple?.(assets);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
};
