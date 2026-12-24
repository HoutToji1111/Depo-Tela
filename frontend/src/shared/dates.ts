const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})/;
const DMY_DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;

export function formatDate(value: unknown) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  const iso = text.match(ISO_DATE);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const dmy = text.match(DMY_DATE);
  if (dmy) {
    return `${dmy[1].padStart(2, '0')}/${dmy[2].padStart(2, '0')}/${dmy[3]}`;
  }
  return text;
}

export function toIsoDate(value: unknown) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  const iso = text.match(ISO_DATE);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = text.match(DMY_DATE);
  if (!dmy) return text;
  const day = dmy[1].padStart(2, '0');
  const month = dmy[2].padStart(2, '0');
  return `${dmy[3]}-${month}-${day}`;
}

export function todayDisplay() {
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${now.getFullYear()}`;
}
