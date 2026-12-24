import { Button as GlisseButton } from 'glisse';
import { useDesignSystem } from '../ds';
import { useRef, useState } from 'react';
import { Dialog, snackbar } from './overlays';
import { AVATAR_PRESETS, imageFileToAvatar } from '../lib/avatar';
import { setData, useData, type Avatar } from '../lib/store';
import { IosBtn } from './ui';

/** Choose the profile picture: a preset emoji or an image from the gallery. Saved with the student's data. */
export function AvatarPicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ios = useDesignSystem() === 'iphone';
  const current = useData().avatar;
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const choose = (avatar: Avatar | null) => {
    setData(() => ({ avatar }));
    onClose();
    snackbar.show(avatar ? 'آواتار تغییر کرد' : 'آواتار حذف شد');
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const value = await imageFileToAvatar(file);
      choose({ kind: 'image', value });
    } catch (e) {
      snackbar.show(e instanceof Error ? e.message : 'تصویر انتخاب نشد.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="انتخاب آواتار"
      actions={<IosBtn type="button" className="btn btn-text ripple" onClick={onClose}>بستن</IosBtn>}
    >
      <div className="avatar-picker">
        <div className="avatar-grid" aria-label="آواتارهای آماده">
          {AVATAR_PRESETS.map((src, i) => {
            const on = current?.kind === 'preset' && current.value === src;
            return (
              <button
                key={src}
                type="button"
               
                className={`avatar-choice ripple ${on ? 'on' : ''}`}
                aria-label={`آواتار ${i + 1}`}
                aria-pressed={on}
                onClick={() => choose({ kind: 'preset', value: src })}
              >
                <img src={src} alt="" />
              </button>
            );
          })}
        </div>
        <div className="avatar-actions">
          <input ref={fileRef} id="avatar-file" type="file" accept="image/*" className="visually-hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          {ios ? (
            <GlisseButton variant="glass" disabled={busy} onClick={() => fileRef.current?.click()}>
              انتخاب از گالری
            </GlisseButton>
          ) : (
            <label htmlFor="avatar-file" className={`btn btn-tonal ripple ${busy ? 'is-disabled' : ''}`}>
              انتخاب از گالری
            </label>
          )}
          {current && (
            <IosBtn type="button" className="btn btn-text" onClick={() => choose(null)}>
              حذف آواتار
            </IosBtn>
          )}
        </div>
      </div>
    </Dialog>
  );
}
