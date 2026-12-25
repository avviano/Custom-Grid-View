/* eslint-disable @typescript-eslint/no-explicit-any */
const LINK_KEYS = ['navigation_path', 'url_path', 'back_path', 'url'];

// Links between the pages of a dashboard have to stay in the copy
export const replaceLinks = (value: any, from: string, to: string): any => {
  if (Array.isArray(value)) {
    return value.map(item => replaceLinks(item, from, to));
  }
  if (!value || typeof value !== 'object') {
    return value;
  }
  const result = {};
  Object.keys(value).forEach(key => {
    const child = value[key];
    const isLink =
      LINK_KEYS.includes(key) &&
      typeof child === 'string' &&
      (child === `/${from}` || ['/', '?', '#'].some(end => child.startsWith(`/${from}${end}`)));
    result[key] = isLink ? `/${to}${child.slice(from.length + 1)}` : replaceLinks(child, from, to);
  });
  return result;
};
