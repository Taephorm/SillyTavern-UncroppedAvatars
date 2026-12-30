# Uncropped Avatars

**English** | [简体中文](README_zh.md)

A [SillyTavern](https://github.com/SillyTavern/SillyTavern) extension that displays character avatars in their original aspect ratio without cropping or distortion, and unlocks freeform avatar cropping.

---

## ✨ Features

- **Original Aspect Ratio**: Preserves the natural aspect ratio of avatars across the Character List, Character Details, Recent Chats, and Chat Window (images already cropped during import cannot be restored).
- **Freeform Avatar Cropper**: Unlocks the fixed 2:3 aspect ratio in the avatar cropper so you can freely drag all four sides and corners without forced resizing.
- **Click-to-Expand & Always Expanded**: Hover over an avatar in the Character List or Character Details panel and click the diagonal arrows in the bottom-right corner to expand it, or enable **Always expanded** to keep them expanded by default.
- **Customizable Frame Sizes**: Adjust the compact base frame size, Character Details scale factor, and max adaptive frame size in extension settings.
- **Optional Full-Width Chat Avatars**: Keep the chat avatar column fixed by default to preserve message layout, or optionally allow wide avatars to expand freely.
- **Memory-Saving Mode**: Loads full-size images only for avatars currently on screen and temporarily reverts off-screen avatars to thumbnails to save memory.
- **Non-Destructive**: Disable the extension anytime in settings to immediately restore SillyTavern's default avatar display.
- **Multi-language**: Built-in support for 11 languages (English, Simplified & Traditional Chinese, Japanese, Korean, Vietnamese, French, German, Spanish, Italian, and Portuguese; other languages default to English).

---

## 📦 Installation

1. Open **SillyTavern** and go to **Extensions** (the stacked blocks icon).
2. Click **Install extension**.
3. Paste the repository URL below and confirm:

```text
https://github.com/Taephorm/SillyTavern-UncroppedAvatars
```

4. Reload the page if needed.

---

## ⚙️ Settings Overview

- **Enable**: Turn off to completely restore SillyTavern's default avatar display.
- **Use thumbnails for off-screen avatars**: Saves memory when you have a large character library; disable if you prefer zero flicker while scrolling.
- **Freeform crop**: Unlocks the avatar crop box aspect ratio and prevents forced server-side resizing.
- **Always expanded (Character List / Character Details)**: Keeps avatars in both panels expanded at their original aspect ratio by default.
- **Chat avatars at full-width (Not recommended)**: Removes the fixed width limit on chat avatar columns so wide images aren't shrunk to fit column width, though this will affect message layout.
- **Base frame size & Character Details scale**: Controls the compact default frame in the Character List and its scaled size in the Character Details panel.
- **Max adaptive frame size**: Sets the upper limit when expanding an avatar (Recent Chats automatically use 75% of this limit; Chat Window avatars keep SillyTavern's own size limits unless full-width mode is enabled).

---

## 📄 License

MIT License — Created by [Taephorm](https://github.com/Taephorm).