import { saveSettingsDebounced } from '../../../../script.js';
import { extension_settings, renderExtensionTemplateAsync } from '../../../extensions.js';
import { getCurrentLocale, addLocaleData, applyLocale } from '../../../i18n.js';

const EXT_NAME = 'UncroppedAvatars';
const SETTINGS_KEY = 'fullAspectAvatars';
const DEFAULTS = {
    enabled: true,
    baseWidth: 36,
    baseHeight: 45,
    detailScale: 1.5,
    maxWidth: 48,
    maxHeight: 60,
    releaseOffscreen: true,
    freeCrop: true,
    defaultExpanded: false,
    freeChatColumn: false,
};
const FULL_STATE = 'full';
const THUMB_STATE = 'thumb';
const EXPANDED_CLASS = 'faa-expanded';
const BTN_CLASS = 'faa-expand-btn';
const EXPAND_ICON = 'fa-solid fa-expand-alt';
const COLLAPSE_ICON = 'fa-solid fa-compress-alt';
const DISPLAY_NAME_KEY = '原比例完整头像';
const CROP_IMAGE_SELECTOR = '.popup-crop-image';
const cropApplied = new WeakSet();
const cropHandlers = new WeakMap();

const EXPANDABLE_SELECTOR = [
    '#rm_print_characters_block .character_select > .avatar:not(.avatar_collage)',
    '#avatar_div_div.add_avatar.avatar',
].join(',');

const TARGET_SELECTOR = [
    '#rm_print_characters_block .character_select > .avatar:not(.avatar_collage) > img',
    '#avatar_div_div.add_avatar.avatar > #avatar_load_preview',
    '.welcomePanel .recentChatList .recentChat > .avatar:not(.avatar_collage) > img',
    '#chat .mes .mesAvatarWrapper > .avatar:not(.avatar_collage) > img',
].join(',');

extension_settings[SETTINGS_KEY] = Object.assign({}, DEFAULTS, extension_settings[SETTINGS_KEY]);
const settings = extension_settings[SETTINGS_KEY];
// 清理 v8 短暂引入的独立展开上限，统一沿用原来的最大宽高
delete settings.expandWidth;
delete settings.expandHeight;

const clamp = (value, min, max, fallback, precision = 0) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    const factor = 10 ** precision;
    return Math.min(max, Math.max(min, Math.round(n * factor) / factor));
};

/** 将服务端的裁切缩略图 URL 映射为原图 URL；无法安全映射时返回 null */
function toOriginalUrl(thumbUrl) {
    if (typeof thumbUrl !== 'string' || !thumbUrl) return null;
    let url;
    try {
        url = new URL(thumbUrl, window.location.href);
    } catch {
        return null;
    }
    if (url.origin !== window.location.origin || url.pathname !== '/thumbnail') return null;
    const type = url.searchParams.get('type');
    const file = url.searchParams.get('file');
    if (!file || (type !== 'avatar' && type !== 'persona')) return null;
    const parts = file.split('/');
    if (parts.some(part => !part || part === '.' || part === '..' || part.includes('\\'))) return null;
    const base = type === 'avatar' ? '/characters/' : '/User%20Avatars/';
    const original = base + parts.map(encodeURIComponent).join('/');
    // 酒馆点击聊天头像放大时用 thumbURL.substring(thumbURL.lastIndexOf('=') + 1) 取文件名
    // （public/script.js:12720）。若 src 不含 '='，整个路径会被当成文件名，拼出
    // '/characters//characters/xxx.png' 导致放大面板里没有图像。追加一个无害的
    // ?file= 尾巴，使该解析仍能拿到正确文件名；服务端 createRouteHandler 取
    // req.params[0]，会忽略查询串，原图照常返回。
    return `${original}?file=${encodeURIComponent(file)}`;
}

function applySizes() {
    const root = document.documentElement;
    root.style.setProperty('--faa-base-w', `${clamp(settings.baseWidth, 24, 200, DEFAULTS.baseWidth)}px`);
    root.style.setProperty('--faa-base-h', `${clamp(settings.baseHeight, 24, 300, DEFAULTS.baseHeight)}px`);
    root.style.setProperty('--faa-detail-scale', String(clamp(settings.detailScale, 1, 3, DEFAULTS.detailScale, 2)));
    root.style.setProperty('--faa-max-w', `${clamp(settings.maxWidth, 30, 600, DEFAULTS.maxWidth)}px`);
    root.style.setProperty('--faa-max-h', `${clamp(settings.maxHeight, 30, 900, DEFAULTS.maxHeight)}px`);
}

const observed = new WeakSet();
const pending = new Set();
let scheduled = false;
let active = false;

const releaseOffscreen = img => {
    if (settings.releaseOffscreen && img.dataset.faaState === FULL_STATE && img.dataset.faaThumb
        && !img.closest(`.${EXPANDED_CLASS}`)) {
        img.dataset.faaState = THUMB_STATE;
        img.src = img.dataset.faaThumb;
    }
};

const observer = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
        if (!settings.enabled) return;
        for (const entry of entries) {
            const img = entry.target;
            if (!img.isConnected) {
                observer.unobserve(img);
                observed.delete(img);
                continue;
            }
            if (entry.isIntersecting) {
                const original = img.dataset.faaOriginal;
                if (original && img.dataset.faaState !== FULL_STATE) {
                    img.dataset.faaState = FULL_STATE;
                    img.src = original;
                }
            } else {
                releaseOffscreen(img);
            }
        }
    }, { rootMargin: '250px 0px' })
    : null;

function forgetImage(img) {
    observer?.unobserve(img);
    observed.delete(img);
    pending.delete(img);
}

function handleImage(img) {
    if (!settings.enabled) return;
    const src = img.getAttribute('src') || '';

    // 忽略本扩展自己写入的 URL，避免 MutationObserver 循环
    if (img.dataset.faaState === FULL_STATE && src === img.dataset.faaOriginal) return;
    if (img.dataset.faaState === THUMB_STATE && src === img.dataset.faaThumb) return;

    const original = toOriginalUrl(src);
    if (!original) {
        delete img.dataset.faaThumb;
        delete img.dataset.faaOriginal;
        delete img.dataset.faaState;
        forgetImage(img);
        return;
    }

    img.dataset.faaThumb = src;
    img.dataset.faaOriginal = original;
    img.dataset.faaState = THUMB_STATE;
    if (img.hasAttribute('loading')) img.dataset.faaOrigLoading = img.getAttribute('loading');
    if (img.hasAttribute('decoding')) img.dataset.faaOrigDecoding = img.getAttribute('decoding');
    img.loading = 'lazy';
    img.decoding = 'async';

    if (!observed.has(img)) {
        observed.add(img);
        if (observer) {
            observer.observe(img);
        } else {
            img.dataset.faaState = FULL_STATE;
            img.src = original;
        }
    }
}

function scheduleScan() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
        scheduled = false;
        if (!settings.enabled) return;
        for (const img of pending) {
            if (img.isConnected) handleImage(img);
        }
        pending.clear();
    });
}

function scanAll() {
    for (const img of document.querySelectorAll(TARGET_SELECTOR)) {
        handleImage(img);
    }
}

function isNearViewport(img) {
    const rect = img.getBoundingClientRect();
    const margin = 250;
    return rect.bottom >= -margin && rect.top <= window.innerHeight + margin
        && rect.right >= -margin && rect.left <= window.innerWidth + margin;
}

function releaseOffscreenImages() {
    for (const img of document.querySelectorAll(TARGET_SELECTOR)) {
        if (img.dataset.faaState === FULL_STATE && !isNearViewport(img)) {
            releaseOffscreen(img);
        }
    }
}

/** 扩展面板的名称取自 manifest.display_name，不走本地化。给它挂 data-i18n，
 *  由 i18n.js 的 MutationObserver 在英文界面替换成词条里的英文名。 */
function localizeExtensionName(root = document) {
    const nodes = [];
    if (root instanceof Element && root.matches?.('.extension_name')) nodes.push(root);
    root.querySelectorAll?.('.extension_name').forEach(el => nodes.push(el));
    for (const el of nodes) {
        if (el.textContent === DISPLAY_NAME_KEY && !el.hasAttribute('data-i18n')) {
            el.dataset.i18n = DISPLAY_NAME_KEY;
        }
    }
}

const nameObserver = new MutationObserver(mutations => {
    for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) localizeExtensionName(node);
        }
    }
});

function injectButton(box) {
    if (box.querySelector(`.${BTN_CLASS}`)) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = BTN_CLASS;
    btn.title = '按原比例展开 / 收起';
    btn.setAttribute('aria-label', '按原比例展开头像');
    // i18n.js 的 MutationObserver 会监听 data-i18n 变化并自动翻译这些属性
    btn.dataset.i18n = '[title]按原比例展开 / 收起;[aria-label]按原比例展开头像';
    const icon = document.createElement('i');
    icon.className = EXPAND_ICON;
    btn.appendChild(icon);
    box.appendChild(btn);
}

function injectButtons(root = document) {
    if (root.nodeType === Node.ELEMENT_NODE && root.matches?.(EXPANDABLE_SELECTOR)) {
        injectButton(root);
    }
    root.querySelectorAll?.(EXPANDABLE_SELECTOR).forEach(injectButton);
}

function applyExpandedState(box, expanded) {
    const btn = box.querySelector(`.${BTN_CLASS}`);
    box.classList.toggle(EXPANDED_CLASS, expanded);
    if (btn) {
        btn.classList.toggle('is-expanded', expanded);
        btn.title = expanded ? '收起' : '按原比例展开 / 收起';
        btn.setAttribute('aria-label', expanded ? '收起头像' : '按原比例展开头像');
        btn.dataset.i18n = expanded ? '[title]收起;[aria-label]收起头像' : '[title]按原比例展开 / 收起;[aria-label]按原比例展开头像';
        const icon = btn.querySelector('i');
        if (icon) icon.className = expanded ? COLLAPSE_ICON : EXPAND_ICON;
    }
    if (expanded) {
        const img = box.querySelector('img');
        if (img) handleImage(img);
    }
}

function onExpandClick(event) {
    if (!settings.enabled) return;
    const btn = event.target instanceof Element ? event.target.closest(`.${BTN_CLASS}`) : null;
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();
    const box = btn.closest(EXPANDABLE_SELECTOR);
    if (!box) return;
    applyExpandedState(box, !box.classList.contains(EXPANDED_CLASS));
}

/** 勾选「角色管理 / 角色详情默认展开」时，让这两个区域的头像保持展开态 */
function applyDefaultExpansion(root = document) {
    if (!settings.enabled || !settings.defaultExpanded) return;
    const boxes = [];
    if (root instanceof Element && root.matches?.(EXPANDABLE_SELECTOR)) boxes.push(root);
    root.querySelectorAll?.(EXPANDABLE_SELECTOR).forEach(box => boxes.push(box));
    for (const box of boxes) {
        if (!box.classList.contains(EXPANDED_CLASS)) applyExpandedState(box, true);
    }
}

function setAllExpanded(expanded) {
    document.querySelectorAll(EXPANDABLE_SELECTOR).forEach(box => applyExpandedState(box, expanded));
}

/** 解除裁切框的固定 2:3 比例，让蓝色框四边与四角可自由拉动，并阻止服务端再强制缩放成 512×768 */
function applyFreeCrop(img) {
    if (!settings.enabled || !settings.freeCrop || cropApplied.has(img)) return;
    const $img = window.jQuery?.(img);
    const cropper = $img?.data?.('cropper');
    if (!cropper) return; // cropper 尚未初始化，等待下一帧重试
    cropApplied.add(img);
    if (img.dataset.faaOrigAspect === undefined) {
        img.dataset.faaOrigAspect = String(cropper.options.aspectRatio ?? '');
    }
    // 先注册监听，再解除比例：popup.js 的 crop 回调先于此处注册并保存 event.detail，
    // 我们的监听随后把 want_resize 改回 false，避免服务端再 cover 成 512×768 的 2:3
    const onCrop = (event) => {
        if (event.detail) event.detail.want_resize = false;
    };
    img.addEventListener('crop', onCrop);
    cropHandlers.set(img, onCrop);
    cropper.setAspectRatio(NaN);
}

function watchCropImage(img) {
    if (cropApplied.has(img)) return;
    let tries = 0;
    const attempt = () => {
        if (!settings.enabled || !img.isConnected || cropApplied.has(img)) return;
        applyFreeCrop(img);
        if (!cropApplied.has(img) && ++tries < 30) requestAnimationFrame(attempt);
    };
    requestAnimationFrame(attempt);
}

function restoreFreeCrop(img) {
    const handler = cropHandlers.get(img);
    if (handler) img.removeEventListener('crop', handler);
    cropHandlers.delete(img);
    const $img = window.jQuery?.(img);
    const cropper = $img?.data?.('cropper');
    if (cropper && img.dataset.faaOrigAspect !== undefined) {
        const orig = Number(img.dataset.faaOrigAspect);
        cropper.setAspectRatio(Number.isFinite(orig) && orig > 0 ? orig : 2 / 3);
    }
    cropApplied.delete(img);
    delete img.dataset.faaOrigAspect;
}

function scanCropImages() {
    document.querySelectorAll(CROP_IMAGE_SELECTOR).forEach(watchCropImage);
}

function restoreAllCropImages() {
    document.querySelectorAll(CROP_IMAGE_SELECTOR).forEach(restoreFreeCrop);
}

const mutationObserver = new MutationObserver(mutations => {
    if (!settings.enabled) return;
    for (const mutation of mutations) {
        if (mutation.type === 'childList') {
            for (const node of mutation.addedNodes) {
                if (node.nodeType !== Node.ELEMENT_NODE) continue;
                if (node.matches?.(TARGET_SELECTOR)) pending.add(node);
                node.querySelectorAll?.(TARGET_SELECTOR).forEach(img => pending.add(img));
                if (node.matches?.(CROP_IMAGE_SELECTOR)) watchCropImage(node);
                node.querySelectorAll?.(CROP_IMAGE_SELECTOR).forEach(watchCropImage);
                injectButtons(node);
                applyDefaultExpansion(node);
                const parentBox = node.closest?.(EXPANDABLE_SELECTOR);
                if (parentBox) applyDefaultExpansion(parentBox);
            }
            for (const node of mutation.removedNodes) {
                if (node.nodeType !== Node.ELEMENT_NODE) continue;
                if (node.matches?.(TARGET_SELECTOR)) forgetImage(node);
                node.querySelectorAll?.(TARGET_SELECTOR).forEach(forgetImage);
            }
        } else if (mutation.type === 'attributes' && mutation.target.matches?.(TARGET_SELECTOR)) {
            pending.add(mutation.target);
        }
    }
    scheduleScan();
});

const SIZE_VARS = ['--faa-base-w', '--faa-base-h', '--faa-detail-scale', '--faa-max-w', '--faa-max-h'];

function clearSizes() {
    SIZE_VARS.forEach(name => document.documentElement.style.removeProperty(name));
}

function enable() {
    if (active) return;
    active = true;
    applySizes();
    document.body.classList.add('faa-enabled');
    document.body.classList.toggle('faa-free-chat-column', Boolean(settings.freeChatColumn));
    document.addEventListener('click', onExpandClick, true);
    injectButtons();
    applyDefaultExpansion();
    scanAll();
    if (settings.freeCrop) scanCropImages();
    mutationObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['src'],
    });
}

function disable() {
    if (!active) return;
    active = false;
    document.body.classList.remove('faa-enabled');
    document.body.classList.remove('faa-free-chat-column');
    document.removeEventListener('click', onExpandClick, true);
    mutationObserver.disconnect();
    restoreAllCropImages();
    document.querySelectorAll(`.${BTN_CLASS}`).forEach(btn => btn.remove());
    document.querySelectorAll(`.${EXPANDED_CLASS}`).forEach(el => el.classList.remove(EXPANDED_CLASS));
    for (const img of document.querySelectorAll(TARGET_SELECTOR)) {
        if (img.dataset.faaState === FULL_STATE && img.dataset.faaThumb) {
            img.src = img.dataset.faaThumb;
        }
        if (img.dataset.faaState !== undefined) {
            if (img.dataset.faaOrigLoading !== undefined) img.loading = img.dataset.faaOrigLoading;
            else img.removeAttribute('loading');
            if (img.dataset.faaOrigDecoding !== undefined) img.decoding = img.dataset.faaOrigDecoding;
            else img.removeAttribute('decoding');
            delete img.dataset.faaOrigLoading;
            delete img.dataset.faaOrigDecoding;
        }
        delete img.dataset.faaThumb;
        delete img.dataset.faaOriginal;
        delete img.dataset.faaState;
        delete img.dataset.faaOrigLoading;
        delete img.dataset.faaOrigDecoding;
        forgetImage(img);
    }
    pending.clear();
    clearSizes();
}

async function initSettings() {
    const container = document.getElementById('extensions_settings2');
    if (!container) return;
    const extDirMatch = new URL(import.meta.url).pathname.match(/\/scripts\/extensions\/(.+)\/[^/]+$/);
    const templateExtPath = extDirMatch ? decodeURIComponent(extDirMatch[1]) : `third-party/${EXT_NAME}`;
    const html = await renderExtensionTemplateAsync(templateExtPath, 'settings');
    const $panel = $(html);
    $(container).append($panel);

    const $enabled = $panel.find('#faa_enabled');
    const $release = $panel.find('#faa_release_offscreen');
    const $freeCrop = $panel.find('#faa_free_crop');
    const $defaultExpanded = $panel.find('#faa_default_expanded');
    const $freeChatColumn = $panel.find('#faa_free_chat_column');
    const $baseW = $panel.find('#faa_base_width');
    const $baseH = $panel.find('#faa_base_height');
    const $detailScale = $panel.find('#faa_detail_scale');
    const $maxW = $panel.find('#faa_max_width');
    const $maxH = $panel.find('#faa_max_height');

    $enabled.prop('checked', Boolean(settings.enabled));
    $release.prop('checked', Boolean(settings.releaseOffscreen));
    $freeCrop.prop('checked', Boolean(settings.freeCrop));
    $defaultExpanded.prop('checked', Boolean(settings.defaultExpanded));
    $freeChatColumn.prop('checked', Boolean(settings.freeChatColumn));
    $baseW.val(settings.baseWidth);
    $baseH.val(settings.baseHeight);
    $detailScale.val(settings.detailScale);
    $maxW.val(settings.maxWidth);
    $maxH.val(settings.maxHeight);

    $enabled.on('change', () => {
        settings.enabled = Boolean($enabled.prop('checked'));
        if (settings.enabled) enable(); else disable();
        saveSettingsDebounced();
    });
    $release.on('change', () => {
        settings.releaseOffscreen = Boolean($release.prop('checked'));
        if (settings.releaseOffscreen) releaseOffscreenImages();
        saveSettingsDebounced();
    });
    $freeCrop.on('change', () => {
        settings.freeCrop = Boolean($freeCrop.prop('checked'));
        if (settings.freeCrop) scanCropImages(); else restoreAllCropImages();
        saveSettingsDebounced();
    });
    $defaultExpanded.on('change', () => {
        settings.defaultExpanded = Boolean($defaultExpanded.prop('checked'));
        if (active) setAllExpanded(settings.defaultExpanded);
        saveSettingsDebounced();
    });
    $freeChatColumn.on('change', () => {
        settings.freeChatColumn = Boolean($freeChatColumn.prop('checked'));
        if (settings.enabled) {
            document.body.classList.toggle('faa-free-chat-column', Boolean(settings.freeChatColumn));
        }
        saveSettingsDebounced();
    });
    const bindSize = ($input, key, min, max, precision = 0) => {
        $input.on('input', () => {
            settings[key] = clamp($input.val(), min, max, DEFAULTS[key], precision);
            if (active) applySizes();
            saveSettingsDebounced();
        });
    };
    bindSize($baseW, 'baseWidth', 24, 200);
    bindSize($baseH, 'baseHeight', 24, 300);
    bindSize($detailScale, 'detailScale', 1, 3, 2);
    bindSize($maxW, 'maxWidth', 30, 600);
    bindSize($maxH, 'maxHeight', 30, 900);
}

/** 读取扩展目录下的 JSON 文件；失败或结构不符时返回 null */
async function loadExtensionJson(relPath) {
    try {
        const response = await fetch(new URL(relPath, import.meta.url));
        if (!response.ok) return null;
        const data = await response.json();
        return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
    } catch {
        return null;
    }
}

/** 查找当前语言的专属翻译文件：优先 manifest.i18n 的映射（排除英文文件），其次约定路径 i18n/<locale>.json */
async function loadLocaleTranslations(locale) {
    const candidates = [];
    const manifest = await loadExtensionJson('./manifest.json');
    const mapped = manifest?.i18n?.[locale];
    if (typeof mapped === 'string' && !/(^|\/)en\.json$/i.test(mapped)) {
        candidates.push(mapped.startsWith('.') || mapped.startsWith('/') ? mapped : `./${mapped}`);
    }
    candidates.push(`./i18n/${locale}.json`);
    for (const path of new Set(candidates)) {
        const data = await loadExtensionJson(path);
        if (data) return data;
    }
    return null;
}

/** 词条装配：中文界面保持中文原文（若另有 zh 专属翻译文件则应用）；
 *  其他语言优先使用专属翻译文件（manifest 映射或 i18n/<locale>.json），缺失词条回退英文 */
async function ensureLocaleFallback() {
    const locale = String(getCurrentLocale() || '').toLowerCase();
    if (!locale) return;
    const isChinese = /^zh(?:-|$)/.test(locale);
    const localized = await loadLocaleTranslations(locale);
    if (isChinese) {
        if (localized) {
            addLocaleData(locale, localized);
            applyLocale();
        }
        return;
    }
    const english = await loadExtensionJson('./i18n/en.json');
    const data = localized ? { ...(english || {}), ...localized } : english;
    if (data) {
        addLocaleData(locale, data);
        applyLocale();
    }
}

function init() {
    // 独立于功能开关：即使关闭「启用」，扩展名称仍跟随界面语言
    localizeExtensionName();
    nameObserver.observe(document.body, { childList: true, subtree: true });
    if (settings.enabled) enable();
    ensureLocaleFallback().finally(() => {
        localizeExtensionName();
        initSettings().catch(err => console.warn(`${EXT_NAME}: failed to load settings`, err));
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
    init();
}
