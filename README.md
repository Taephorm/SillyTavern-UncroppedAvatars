# Uncropped Avatars

**English** | [简体中文](README_zh.md)

A [SillyTavern](https://github.com/SillyTavern/SillyTavern) extension that displays character avatars in their original aspect ratio without cropping or distortion.

---

## ✨ Features

- **Original Aspect Ratio**: Preserves the natural aspect ratio of avatars across the Character List, Character Details, Recent Chats, and Chat Window (images already cropped during import cannot be restored).
- **Click-to-Expand**: Hover over an avatar in the Character List or Character Details panel and click the diagonal arrows in the bottom-right corner to expand it up to your configured max size.
- **Customizable Sizes**: Adjust the base frame size, Character Details scale factor, and max adaptive frame size in extension settings.
- **Freeform Avatar Cropper**: Optional toggle to unlock the aspect ratio constraint when cropping a new avatar.
- **Memory-Saving Mode**: Optional mode that loads full-size images only for avatars currently on screen and temporarily reverts off-screen avatars to thumbnails to save memory.
- **Non-Destructive**: Disable the extension anytime in settings to immediately restore SillyTavern's default avatar display.
- **Multi-language**: Built-in English and Simplified Chinese UI (other languages default to English).

---

## 📦 Installation

1. Open **SillyTavern** and go to **Extensions** (the stacked blocks icon).
2. Click **Install extension**.
3. Paste the repository URL below and confirm:

```text
https://github.com/Taephorm/SillyTavern-FullAspectAvatars
```

4. Reload the page if needed.

---

## ⚙️ Settings Overview

- **Enable**: Turn off to completely restore SillyTavern's default avatar display.
- **Use thumbnails for off-screen avatars**: Saves memory when you have a large character library; disable if you prefer zero flicker while scrolling.
- **Freeform crop**: Allows resizing the avatar crop box freely without a fixed aspect ratio.
- **Base frame size & Character Details scale**: Controls the compact default frame in the Character List and its scaled size in the Character Details panel.
- **Max adaptive frame size**: Sets the upper limit when expanding an avatar (Recent Chats use 75% of this limit; Chat Window avatars keep SillyTavern's own size limits and fixed column width).

---

## 📄 License

MIT License — Created by [Taephorm](https://github.com/Taephorm).