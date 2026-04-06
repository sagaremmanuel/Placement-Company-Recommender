export const normalizeText = (value = '') => value.trim().toLowerCase();

export const normalizeArray = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value
      .map((item) => normalizeText(String(item)))
      .filter(Boolean);
  }

  return String(value)
    .split(/[|,;/]/)
    .map((item) => normalizeText(item))
    .filter(Boolean);
};

export const toTitleCase = (value = '') =>
  value
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
