# Uncropped Avatars (原比例完整头像)

A [SillyTavern](https://github.com/SillyTavern/SillyTavern) extension that displays character avatars in their original aspect ratio without cropping or distortion.

一个用于 [SillyTavern（酒馆）](https://github.com/SillyTavern/SillyTavern) 的界面扩展，按原始比例完整显示角色头像，不再被默认方框裁切或拉伸。

---

## ✨ Features / 主要功能

- **Original Aspect Ratio / 原比例完整显示**：Preserves the natural aspect ratio of avatars across the Character List, Character Details, Recent Chats, and Chat Window (images already cropped during import cannot be restored).
- **Click-to-Expand / 悬停一键展开**：Hover over an avatar in the Character List or Character Details panel and click the diagonal arrows (`⤢`) in the bottom-right corner to expand it up to your configured max size.
- **Customizable Sizes / 自定义尺寸**：Adjust the base frame size, Character Details scale factor, and max adaptive frame size in extension settings.
- **Freeform Avatar Cropper / 自由比例裁剪**：Optional toggle to unlock the aspect ratio constraint when cropping a new avatar.
- **Memory-Saving Mode / 离屏自动换回缩略图**：Optional mode that loads full-size images only for avatars visible on screen and temporarily reverts off-screen avatars to small thumbnails to save memory.
- **Non-Destructive / 一键还原**：Disable the extension anytime in settings to immediately restore SillyTavern's default avatar display.
- **Multi-language / 多语言支持**：Built-in Simplified Chinese and English UI (other languages default to English).

---

## 📦 Installation / 安装方法

1. Open **SillyTavern** and go to **Extensions** (the stacked blocks icon).
2. Click **Install extension**.
3. Paste the repository URL below and confirm:

```text
https://github.com/Taephorm/SillyTavern-FullAspectAvatars
```

4. Reload the page if needed.

**中文安装步骤：**
1. 打开酒馆右上角 **扩展（方块图标）** -> 点击 **安装扩展（Install extension）**。
2. 粘贴上方仓库链接并确认安装，刷新页面即可使用。

---

## ⚙️ Settings Overview / 设置说明

- **Enable**：Turn off to completely restore SillyTavern's default avatar style.
- **Use thumbnails for off-screen avatars**：Saves memory when you have a large character library; disable if you prefer zero flicker while scrolling.
- **Freeform crop**：Allows resizing the avatar crop box freely without a fixed aspect ratio.
- **Base frame size & Character Details scale**：Controls the compact default frame in the Character List and its scaled size in Character Details.
- **Max adaptive frame size**：Sets the upper limit when expanding an avatar (Recent Chats use 75% of this limit; Chat Window avatars keep SillyTavern's own size limits and fixed column width).

---

## 📄 License

MIT License — Created by [Taephorm](https://github.com/Taephorm).
