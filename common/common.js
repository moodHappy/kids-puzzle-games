(function () {
  const STAR_KEY = 'kids_total_stars';

  function getHomeUrl() {
    // 兼容部署在仓库子路径（如 /kids-puzzle-games/）和本地预览
    const path = window.location.pathname;
    const idx = path.indexOf('/games/');
    if (idx !== -1) {
      return path.slice(0, idx) + '/index.html';
    }
    return '../../index.html';
  }

  function injectHomeButton() {
    if (document.getElementById('kidsHomeBtn')) return;

    const btn = document.createElement('button');
    btn.id = 'kidsHomeBtn';
    btn.type = 'button';
    btn.textContent = '🏠';
    btn.title = '返回主页';
    btn.onclick = () => {
      window.location.href = getHomeUrl();
    };

    const topBar = document.querySelector('.top-bar');
    if (topBar) {
      // 如果游戏已有顶部栏，优雅地插到最左边
      btn.style.cssText = `
        border: none;
        border-radius: 16px;
        width: 48px;
        height: 44px;
        font-size: 24px;
        background: #E6DEC8;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        margin-right: 8px;
      `;
      topBar.insertBefore(btn, topBar.firstChild);
    } else {
      // 没有顶部栏，则悬浮在左上角
      btn.style.cssText = `
        position: fixed;
        top: 12px;
        left: 12px;
        z-index: 9999;
        border: none;
        border-radius: 50%;
        width: 52px;
        height: 52px;
        font-size: 26px;
        background: rgba(255, 255, 255, 0.92);
        box-shadow: 0 4px 12px rgba(90, 78, 60, 0.18);
        cursor: pointer;
      `;
      document.body.appendChild(btn);
    }
  }

  // 对外暴露星星读写方法
  window.KidsCommon = {
    getStars() {
      return parseInt(localStorage.getItem(STAR_KEY) || '0', 10);
    },
    addStars(count = 1) {
      const next = this.getStars() + count;
      localStorage.setItem(STAR_KEY, String(next));
      return next;
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectHomeButton);
  } else {
    injectHomeButton();
  }
})();