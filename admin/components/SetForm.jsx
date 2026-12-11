'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DEFAULT_SHIPPING, normalizeShipping } from '@/lib/shipping';
import { money, slugify } from '@/lib/format';
import { swatchStyle } from '@/lib/swatch';
import {
  SWATCH_PRESETS,
  TWO_TONE_PRESETS,
  colourLabelSummary,
  emptyColourVariant,
  resolveSetColourVariants,
  swatchFromLabel,
} from '@/lib/set-colours';

function emptyForm() {
  return {
    setCode: '',
    name: '',
    slug: '',
    description: '',
    material: '925 Sterling Silver',
    design: '',
    typeLabel: 'Jewellery Set',
    colour: '',
    colourVariants: [
      { ...emptyColourVariant('Gold'), isPrimary: true },
      emptyColourVariant('Silver'),
    ],
    setSku: '',
    priceOverride: '',
    heroUrl: '',
    gallery: [],
    badge: 'Set',
    status: 'draft',
    active: true,
    sortOrder: 0,
    shipping: normalizeShipping(DEFAULT_SHIPPING),
    items: [],
  };
}

function fromInitial(initial) {
  if (!initial) return emptyForm();
  const colourVariants = resolveSetColourVariants(initial);
  return {
    setCode: initial.setCode || '',
    name: initial.name || '',
    slug: initial.slug || '',
    description: initial.description || '',
    material: initial.material || '925 Sterling Silver',
    design: initial.design || '',
    typeLabel: initial.typeLabel || 'Jewellery Set',
    colour: initial.colour || colourLabelSummary(colourVariants),
    colourVariants: colourVariants.length
      ? colourVariants
      : [{ ...emptyColourVariant('Silver'), isPrimary: true }],
    setSku: initial.setSku || '',
    priceOverride:
      initial.priceOverride == null || initial.priceOverride === ''
        ? ''
        : String(initial.priceOverride),
    heroUrl: initial.heroUrl || '',
    gallery: Array.isArray(initial.gallery) ? initial.gallery : [],
    badge: initial.badge || '',
    status: initial.status || 'draft',
    active: initial.active !== false,
    sortOrder: initial.sortOrder || 0,
    shipping: normalizeShipping(initial.shipping || DEFAULT_SHIPPING),
    items: (initial.items || []).map((it) => ({
      familyId: it.familyId,
      variantId: it.variantId,
      familyName: it.familyName,
      familyCategory: it.familyCategory,
      variantSlug: it.variantSlug,
      colorLabel: it.colorLabel,
      price: it.price,
      outOfStock: it.outOfStock,
      heroUrl: it.heroUrl,
    })),
  };
}

/** Append uploaded images, skipping URLs already in the gallery. */
function mergeGallery(existing = [], added = []) {
  const next = [...(existing || [])];
  for (const img of added) {
    if (!next.some((g) => g.url === img.url)) next.push(img);
  }
  return next;
}

/** action: 'cover' moves the image to index 0; 'remove' drops it. */
function editGalleryList(list = [], action, index) {
  const next = [...(list || [])];
  if (action === 'remove') {
    next.splice(index, 1);
    return next;
  }
  if (action === 'cover' && index > 0) {
    const [img] = next.splice(index, 1);
    next.unshift(img);
  }
  return next;
}

function withGallery(colour, gallery) {
  return { ...colour, gallery, heroUrl: gallery[0]?.url || '' };
}

function GalleryEditor({ images = [], busy = false, disabled = false, addLabel, emptyText, onAdd, onEdit, onClear }) {
  return (
    <div className="space-y-3">
      <label
        className={`relative flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-[#2d2b2b]/20 bg-[#faf7f2] px-4 py-3 text-center ${
          disabled ? 'opacity-60' : ''
        }`}
      >
        <span className="font-label text-[10px] tracking-[0.14em] text-[#5e062a] uppercase">
          {busy ? 'Uploading…' : addLabel}
        </span>
        <input
          type="file"
          accept="image/*"
          multiple
          className="absolute inset-0 cursor-pointer opacity-0"
          disabled={disabled}
          onChange={(e) => {
            const files = [...(e.target.files || [])];
            e.target.value = '';
            if (files.length) onAdd(files);
          }}
        />
      </label>

      {images.length ? (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((img, i) => (
            <li
              key={`${img.url}-${i}`}
              className="relative aspect-square overflow-hidden rounded-lg border border-[#2d2b2b]/10 bg-white"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" className="h-full w-full object-contain p-1" />
              {i === 0 ? (
                <span className="absolute top-1 left-1 rounded-full bg-white/95 px-1.5 py-0.5 font-label text-[8px] tracking-[0.12em] text-[#3a342f] uppercase ring-1 ring-[#2d2b2b]/10">
                  Cover
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onEdit('cover', i)}
                  className="absolute top-1 left-1 rounded-full bg-white/95 px-1.5 py-0.5 font-label text-[8px] tracking-[0.12em] text-[#5e062a] uppercase ring-1 ring-[#2d2b2b]/10"
                >
                  Make cover
                </button>
              )}
              <button
                type="button"
                aria-label="Remove image"
                onClick={() => onEdit('remove', i)}
                className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/95 text-[12px] leading-none text-[#5e062a] ring-1 ring-[#2d2b2b]/10"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-amber-800">{emptyText}</p>
      )}

      {images.length ? (
        <button
          type="button"
          className="text-[11px] tracking-[0.12em] text-[#5e062a] uppercase"
          onClick={onClear}
        >
          Clear gallery
        </button>
      ) : null}
    </div>
  );
}

export default function SetForm({ initial = null }) {
  const router = useRouter();
  const [form, setForm] = useState(() => fromInitial(initial));
  const formRef = useRef(form);
  formRef.current = form;

  const [picker, setPicker] = useState([]);
  const [pickerQ, setPickerQ] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [uploading, setUploading] = useState(false);
  const [colourUploadId, setColourUploadId] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/sets?picker=1', { credentials: 'same-origin' });
        const data = await res.json().catch(() => ({}));
        if (!cancelled && res.ok) setPicker(data.products || []);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const membersSum = useMemo(
    () => form.items.reduce((s, it) => s + (Number(it.price) || 0), 0),
    [form.items],
  );
  const overrideNum =
    form.priceOverride === '' ? null : Math.max(0, Math.round(Number(form.priceOverride) || 0));
  const setPrice = overrideNum != null ? overrideNum : membersSum;
  const anyOos = form.items.some((it) => it.outOfStock);

  function patch(partial) {
    setForm((f) => ({ ...f, ...partial }));
  }

  function addProduct(p) {
    setForm((f) => {
      if (f.items.some((it) => it.familyId === p.familyId)) return f;
      return {
        ...f,
        items: [
          ...f.items,
          {
            familyId: p.familyId,
            variantId: p.variantId,
            familyName: p.name,
            familyCategory: p.category,
            variantSlug: p.variantSlug,
            colorLabel: p.colorLabel,
            price: p.price,
            outOfStock: p.outOfStock,
            heroUrl: p.heroUrl,
          },
        ],
      };
    });
  }

  function removeItem(familyId) {
    setForm((f) => ({ ...f, items: f.items.filter((it) => it.familyId !== familyId) }));
  }

  function selectVariant(familyId, variant) {
    setForm((f) => ({
      ...f,
      items: f.items.map((it) =>
        it.familyId === familyId
          ? {
              ...it,
              variantId: variant.id,
              variantSlug: variant.slug,
              colorLabel: variant.colorLabel,
              price: variant.price,
              outOfStock: variant.outOfStock,
              heroUrl: variant.heroUrl,
            }
          : it,
      ),
    }));
  }

  function patchColour(id, partial) {
    setForm((f) => ({
      ...f,
      colourVariants: (f.colourVariants || []).map((c) =>
        c.id === id ? { ...c, ...partial } : c,
      ),
    }));
  }

  function addColour(label = 'Gold') {
    setForm((f) => {
      const next = emptyColourVariant(label);
      const list = [...(f.colourVariants || [])];
      if (!list.length) next.isPrimary = true;
      return { ...f, colourVariants: [...list, next] };
    });
  }

  function removeColour(id) {
    setForm((f) => {
      let list = (f.colourVariants || []).filter((c) => c.id !== id);
      if (list.length && !list.some((c) => c.isPrimary)) {
        list = list.map((c, i) => ({ ...c, isPrimary: i === 0 }));
      }
      return { ...f, colourVariants: list };
    });
  }

  function setPrimaryColour(id) {
    setForm((f) => ({
      ...f,
      colourVariants: (f.colourVariants || []).map((c) => ({
        ...c,
        isPrimary: c.id === id,
      })),
    }));
  }

  function editColourGallery(colourId, action, index) {
    setForm((f) => ({
      ...f,
      colourVariants: (f.colourVariants || []).map((c) =>
        c.id === colourId ? withGallery(c, editGalleryList(c.gallery, action, index)) : c,
      ),
    }));
  }

  function editSetGallery(action, index) {
    setForm((f) => ({ ...f, gallery: editGalleryList(f.gallery, action, index) }));
  }

  async function uploadFiles(files, { colourId = null } = {}) {
    setUploading(true);
    setColourUploadId(colourId || '');
    setError('');
    try {
      const uploaded = [];
      for (const file of files) {
        const body = new FormData();
        body.append('file', file);
        const res = await fetch('/api/upload', { method: 'POST', body });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Upload failed');
        uploaded.push({ url: data.url, kind: 'image' });
      }
      if (colourId) {
        setForm((f) => {
          const colourVariants = (f.colourVariants || []).map((c) =>
            c.id === colourId ? withGallery(c, mergeGallery(c.gallery, uploaded)) : c,
          );
          const uploadedColour = colourVariants.find((c) => c.id === colourId);
          return {
            ...f,
            colourVariants,
            heroUrl: uploadedColour?.isPrimary ? uploadedColour.heroUrl || f.heroUrl : f.heroUrl,
          };
        });
        setNotice(`Added ${uploaded.length} image(s) to the colour gallery — click Save set to publish.`);
      } else {
        setForm((f) => {
          const gallery = mergeGallery(f.gallery, uploaded);
          return { ...f, gallery, heroUrl: f.heroUrl || gallery[0]?.url || '' };
        });
        setNotice(`Added ${uploaded.length} image(s) to the set gallery — click Save set to publish.`);
      }
    } catch (err) {
      setError(err.message || 'Upload failed');
    } finally {
      setUploading(false);
      setColourUploadId('');
    }
  }

  async function onSave(e) {
    e?.preventDefault?.();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const f = formRef.current;
      const colourVariants = f.colourVariants || [];
      const primary =
        colourVariants.find((c) => c.isPrimary && c.heroUrl) ||
        colourVariants.find((c) => c.heroUrl) ||
        colourVariants[0] ||
        null;
      const payload = {
        id: initial?.id,
        setCode: f.setCode,
        name: f.name,
        slug: f.slug || slugify(f.name),
        description: f.description,
        material: f.material,
        design: f.design,
        typeLabel: f.typeLabel,
        colour: colourLabelSummary(colourVariants) || f.colour,
        colourVariants,
        setSku: f.setSku,
        priceOverride: f.priceOverride === '' ? null : Number(f.priceOverride),
        // Card cover comes from the primary colour; set gallery is the fallback.
        heroUrl: primary?.heroUrl || f.gallery?.[0]?.url || f.heroUrl || '',
        gallery: f.gallery,
        badge: f.badge,
        status: f.status,
        active: f.active,
        sortOrder: f.sortOrder,
        shipping: normalizeShipping(f.shipping),
        items: f.items.map((it) => ({
          familyId: it.familyId,
          variantId: it.variantId,
        })),
      };
      const url = initial?.id ? `/api/sets/${initial.id}` : '/api/sets';
      const res = await fetch(url, {
        method: initial?.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setNotice('Saved');
      if (!initial?.id && data.set?.id) {
        router.replace(`/sets/${data.set.id}`);
      }
    } catch (err) {
      setError(err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  const filteredPicker = useMemo(() => {
    const q = pickerQ.trim().toLowerCase();
    const selected = new Set(form.items.map((it) => it.familyId));
    return picker.filter((p) => {
      if (selected.has(p.familyId)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q) ||
        p.variantSlug?.toLowerCase().includes(q)
      );
    });
  }, [picker, pickerQ, form.items]);

  return (
    <form onSubmit={onSave} className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-4xl">
            {initial ? 'Edit set' : 'New set'}
          </h1>
          <p className="mt-1 text-sm text-[#7a736c]">
            Own hero images + pick existing products. Set price defaults to the sum of members.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn-primary" disabled={saving || uploading}>
            {saving ? 'Saving…' : 'Save set'}
          </button>
        </div>
      </div>

      {error ? <p className="text-sm text-[#5e062a]">{error}</p> : null}
      {notice ? <p className="text-sm text-emerald-700">{notice}</p> : null}

      <section className="card space-y-4 p-5">
        <p className="font-label text-[10px] tracking-[0.16em] text-[#7a736c] uppercase">Basics</p>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block md:col-span-2">
            <span className="text-xs text-[#7a736c]">Name</span>
            <input
              className="input mt-1"
              value={form.name}
              onChange={(e) => {
                const name = e.target.value;
                patch({
                  name,
                  slug: form.slug && initial ? form.slug : slugify(name),
                });
              }}
              required
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#7a736c]">Slug</span>
            <input
              className="input mt-1"
              value={form.slug}
              onChange={(e) => patch({ slug: slugify(e.target.value) })}
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#7a736c]">Set code</span>
            <input
              className="input mt-1"
              value={form.setCode}
              onChange={(e) => patch({ setCode: e.target.value })}
              placeholder="S01"
            />
          </label>
          <label className="block md:col-span-2">
            <span className="text-xs text-[#7a736c]">Description</span>
            <textarea
              className="input mt-1 min-h-[110px]"
              value={form.description}
              onChange={(e) => patch({ description: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#7a736c]">Material</span>
            <input
              className="input mt-1"
              value={form.material}
              onChange={(e) => patch({ material: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#7a736c]">Design</span>
            <input
              className="input mt-1"
              value={form.design}
              onChange={(e) => patch({ design: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#7a736c]">Type</span>
            <input
              className="input mt-1"
              value={form.typeLabel}
              onChange={(e) => patch({ typeLabel: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#7a736c]">Set SKU (optional)</span>
            <input
              className="input mt-1"
              value={form.setSku}
              onChange={(e) => patch({ setSku: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#7a736c]">Badge</span>
            <input
              className="input mt-1"
              value={form.badge}
              onChange={(e) => patch({ badge: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#7a736c]">Status</span>
            <select
              className="input mt-1"
              value={form.status}
              onChange={(e) => patch({ status: e.target.value })}
            >
              <option value="draft">Draft</option>
              <option value="active">Active</option>
            </select>
          </label>
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <div>
          <p className="font-label text-[10px] tracking-[0.16em] text-[#7a736c] uppercase">
            Set gallery (fallback)
          </p>
          <p className="mt-1 max-w-xl text-sm text-[#7a736c]">
            Used on the card for any colour that has no gallery of its own. First image is the
            cover, second image shows on hover.
          </p>
        </div>
        <GalleryEditor
          images={form.gallery || []}
          busy={uploading && !colourUploadId}
          disabled={uploading}
          addLabel="+ Add set images"
          emptyText="No set gallery yet. Colours without their own gallery will show no card images."
          onAdd={(files) => uploadFiles(files)}
          onEdit={editSetGallery}
          onClear={() => patch({ gallery: [] })}
        />
      </section>

      <section className="card space-y-5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-label text-[10px] tracking-[0.16em] text-[#7a736c] uppercase">
              Colours &amp; galleries
            </p>
            <p className="mt-1 max-w-xl text-sm text-[#7a736c]">
              Each colour has its own gallery (e.g. Gold, Silver). First image = card cover,
              second image = hover. A colour with no images uses the set gallery above.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {['Gold', 'Silver', 'Pink', 'White', 'Blue', 'Green'].map((label) => (
              <button
                key={label}
                type="button"
                className="rounded-full border border-[#e6dfd4] bg-white px-3 py-1.5 text-[10px] tracking-[0.12em] text-[#3a342f] uppercase"
                onClick={() => addColour(label)}
              >
                + {label}
              </button>
            ))}
            <button
              type="button"
              className="rounded-full border border-[#e6dfd4] bg-white px-3 py-1.5 text-[10px] tracking-[0.12em] text-[#3a342f] uppercase"
              onClick={() => addColour('Custom')}
            >
              + Custom
            </button>
          </div>
        </div>

        <ul className="grid gap-4 lg:grid-cols-2">
          {(form.colourVariants || []).map((colour) => {
            const busy = uploading && colourUploadId === colour.id;
            return (
              <li
                key={colour.id}
                className="overflow-hidden rounded-2xl border border-[#2d2b2b]/10 bg-white"
              >
                <div className="p-4 pb-0">
                  <GalleryEditor
                    images={colour.gallery || []}
                    busy={busy}
                    disabled={uploading}
                    addLabel={`+ Add ${colour.label || 'colour'} images`}
                    emptyText={`No ${colour.label || 'colour'} gallery yet — card uses the set gallery.`}
                    onAdd={(files) => uploadFiles(files, { colourId: colour.id })}
                    onEdit={(action, index) => editColourGallery(colour.id, action, index)}
                    onClear={() => patchColour(colour.id, { heroUrl: '', gallery: [] })}
                  />
                </div>

                <div className="space-y-3 border-t border-[#2d2b2b]/8 p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className="h-8 w-8 rounded-full border border-[#2d2b2b]/15 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]"
                      style={swatchStyle(colour.swatch)}
                      aria-hidden
                    />
                    <label className="block min-w-0 flex-1">
                      <span className="text-xs text-[#7a736c]">Colour label</span>
                      <input
                        className="input mt-1"
                        value={colour.label}
                        onChange={(e) => {
                          const label = e.target.value;
                          patchColour(colour.id, {
                            label,
                            swatch: swatchFromLabel(label) || colour.swatch,
                          });
                        }}
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[...SWATCH_PRESETS, ...TWO_TONE_PRESETS].slice(0, 14).map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        title={preset.label}
                        onClick={() =>
                          patchColour(colour.id, {
                            label: preset.label,
                            swatch: preset.swatch,
                          })
                        }
                        className="h-6 w-6 rounded-full border border-[#2d2b2b]/15"
                        style={swatchStyle(preset.swatch)}
                      />
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-sm text-[#3a342f]">
                      <input
                        type="radio"
                        name="primary-colour"
                        checked={!!colour.isPrimary}
                        onChange={() => setPrimaryColour(colour.id)}
                      />
                      Primary on card
                    </label>
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] text-[#7a736c]">
                        {(colour.gallery || []).length} image
                        {(colour.gallery || []).length === 1 ? '' : 's'}
                      </span>
                      <button
                        type="button"
                        className="text-[11px] tracking-[0.12em] text-[#5e062a] uppercase"
                        onClick={() => removeColour(colour.id)}
                        disabled={(form.colourVariants || []).length <= 1}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-label text-[10px] tracking-[0.16em] text-[#7a736c] uppercase">
              Products in this set
            </p>
            <p className="mt-1 text-sm text-[#7a736c]">
              Select existing pieces. Stock of the set follows the members.
            </p>
          </div>
          <div className="rounded-2xl border border-[#2d2b2b]/8 bg-[#faf7f2] px-4 py-3 text-right">
            <p className="text-[10px] tracking-[0.14em] text-[#7a736c] uppercase">Set cost</p>
            <p className="font-num text-2xl text-[#5e062a]">{money(setPrice)}</p>
            <p className="mt-0.5 text-[11px] text-[#7a736c]">
              Members sum {money(membersSum)}
              {overrideNum != null ? ' · override on' : ''}
              {anyOos ? ' · some members OOS' : ''}
            </p>
          </div>
        </div>

        <label className="block max-w-xs">
          <span className="text-xs text-[#7a736c]">Price override (optional, INR)</span>
          <input
            className="input mt-1"
            type="number"
            min="0"
            placeholder={`Leave blank → ${membersSum}`}
            value={form.priceOverride}
            onChange={(e) => patch({ priceOverride: e.target.value })}
          />
        </label>

        <ul className="space-y-3">
          {form.items.map((it) => {
            const family = picker.find((p) => p.familyId === it.familyId);
            return (
              <li
                key={it.familyId}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#2d2b2b]/8 px-3 py-3"
              >
                <div className="h-14 w-12 overflow-hidden rounded-lg bg-[#faf7f2]">
                  {it.heroUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={it.heroUrl} alt="" className="h-full w-full object-cover" />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-[#2d2b2b]">{it.familyName}</p>
                  <p className="text-[11px] text-[#7a736c]">
                    {it.familyCategory} · {money(it.price)}
                    {it.outOfStock ? ' · Out of stock' : ''}
                  </p>
                  {family?.variants?.length > 1 ? (
                    <select
                      className="input mt-2 max-w-xs py-1.5 text-sm"
                      value={it.variantId || ''}
                      onChange={(e) => {
                        const v = family.variants.find((x) => x.id === e.target.value);
                        if (v) selectVariant(it.familyId, v);
                      }}
                    >
                      {family.variants.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.colorLabel || v.slug} · {money(v.price)}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="text-[11px] tracking-[0.12em] text-[#5e062a] uppercase"
                  onClick={() => removeItem(it.familyId)}
                >
                  Remove
                </button>
              </li>
            );
          })}
          {!form.items.length ? (
            <p className="text-sm text-[#7a736c]">No products selected yet.</p>
          ) : null}
        </ul>

        <div className="border-t border-[#2d2b2b]/8 pt-4">
          <input
            className="input mb-3"
            placeholder="Search products to add…"
            value={pickerQ}
            onChange={(e) => setPickerQ(e.target.value)}
          />
          <ul className="max-h-64 space-y-2 overflow-y-auto">
            {filteredPicker.slice(0, 40).map((p) => (
              <li key={p.familyId}>
                <button
                  type="button"
                  onClick={() => addProduct(p)}
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-[#faf7f2]"
                >
                  <div className="h-10 w-8 overflow-hidden rounded bg-[#eee]">
                    {p.heroUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.heroUrl} alt="" className="h-full w-full object-cover" />
                    ) : null}
                  </div>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {p.name}
                    <span className="text-[#7a736c]"> · {p.category} · {money(p.price)}</span>
                  </span>
                  <span className="font-label text-[10px] tracking-[0.14em] text-[#5e062a] uppercase">
                    Add
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card space-y-3 p-5">
        <p className="font-label text-[10px] tracking-[0.16em] text-[#7a736c] uppercase">
          Shipping defaults
        </p>
        <label className="block">
          <span className="text-xs text-[#7a736c]">Intro</span>
          <textarea
            className="input mt-1 min-h-[72px]"
            value={form.shipping.intro}
            onChange={(e) =>
              patch({ shipping: { ...form.shipping, intro: e.target.value } })
            }
          />
        </label>
        <label className="block">
          <span className="text-xs text-[#7a736c]">Note</span>
          <textarea
            className="input mt-1 min-h-[72px]"
            value={form.shipping.note}
            onChange={(e) =>
              patch({ shipping: { ...form.shipping, note: e.target.value } })
            }
          />
        </label>
      </section>

      <button type="submit" className="btn-primary" disabled={saving || uploading}>
        {saving ? 'Saving…' : 'Save set'}
      </button>
    </form>
  );
}
