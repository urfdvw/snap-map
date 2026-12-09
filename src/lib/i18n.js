const STR = {
  en: {
    allKit: 'all (every part, unlimited)',
    search: 'Search name or value',
    undo: 'Undo',
    rotate: 'Rotate (R)',
    putBack: 'Return to library',
    toFront: 'Bring to front',
    toBack: 'Send to back',
    copyImage: 'Copy image',
    downloadImage: 'Download image',
    downloadJson: 'Download JSON',
    importJson: 'Import JSON',
    language: 'Language',
    left: '{n} left',
    side_L: 'L',
    side_R: 'R',
    color_green: 'Green', color_orange: 'Orange', color_purple: 'Purple', color_yellow: 'Yellow', color_white: 'White',
    color_gray: 'Gray', color_red: 'Red', color_black: 'Black', color_blue: 'Blue',
    jumperName: '{color} {n} {side}',
    switchBlocked: 'Cannot switch kit: parts on the board exceed its limits.\n{errors}',
    clipboardUnsupported: 'This browser cannot copy images; use "Download image" instead.',
    exportFailed: 'Failed to export the image',
    renderFailed: 'Failed to render the image',
    errNotProject: 'Not a valid project JSON',
    errVersion: 'Unsupported project version: {v}',
    errKit: 'Kit uuid does not match: {v}',
    errPlaced: 'placed must be an array',
    errRotation: '{at}: invalid rotation',
    errCell: '{at}: col/row must be integers',
    errJumper: '{at}: jumper {v} is not in the kit',
    errPart: '{at}: part uuid does not match: {v}',
    errValue: '{at}: value "{v}" does not belong to part {p}',
    errBounds: '{at}: contacts are outside the board',
    errLimit: 'Exceeds kit limits:\n{errors}',
    limitNotInKit: '{key} is not in the kit',
    limitOver: '{name}: {n} placed, kit has only {total}',
  },
  zh: {
    allKit: 'all(全部,无限量)',
    search: '搜索名称或值',
    undo: '撤销',
    rotate: '旋转 (R)',
    putBack: '放回元件库',
    toFront: '移到最前',
    toBack: '移到最后',
    copyImage: '复制图片',
    downloadImage: '下载图片',
    downloadJson: '下载 JSON',
    importJson: '导入 JSON',
    language: '语言',
    left: '剩 {n}',
    side_L: '左',
    side_R: '右',
    color_green: '绿', color_orange: '橙', color_purple: '紫', color_yellow: '黄', color_white: '白',
    color_gray: '灰', color_red: '红', color_black: '黑', color_blue: '蓝',
    jumperName: '{color}{n}{side}',
    switchBlocked: '无法切换套件,板子上的元件超出限额:\n{errors}',
    clipboardUnsupported: '当前浏览器不支持复制图片,请使用"下载图片"',
    exportFailed: '导出图片失败',
    renderFailed: '渲染图片失败',
    errNotProject: '不是有效的工程 json',
    errVersion: '不支持的工程版本:{v}',
    errKit: '套件 uuid 不匹配:{v}',
    errPlaced: 'placed 必须是数组',
    errRotation: '{at}: rotation 无效',
    errCell: '{at}: col/row 必须是整数',
    errJumper: '{at}: 跳线 {v} 不在套件中',
    errPart: '{at}: 元件 uuid 不匹配:{v}',
    errValue: '{at}: 值 {v} 不属于元件 {p}',
    errBounds: '{at}: 触点超出板子',
    errLimit: '超出套件限额:\n{errors}',
    limitNotInKit: '套件中没有 {key}',
    limitOver: '{name}:已放置 {n},套件只有 {total}',
  },
}

export const LANGS = { en: 'English', zh: '中文' }

let lang = 'en'
export const getLang = () => lang
export const setLang = (l) => { if (STR[l]) lang = l }
export const initialLang = () => {
  try {
    const s = localStorage.getItem('lang')
    return STR[s] ? s : 'en'
  } catch {
    return 'en'
  }
}

export function t(key, params = {}) {
  return (STR[lang][key] ?? STR.en[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => params[k] ?? '')
}
