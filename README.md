# 數獨（PixiJS v8 + TypeScript）

由「我的 AI Team」遊戲開發部（小卡、豆豆、彩彩、抓抓）設計，實際跑過測試後完成。

**線上玩：** https://mrliuyo.github.io/sudoku/

每次推到 `main`，GitHub Actions 會自動檢查、測試、打包並更新網站。

## 執行

需要 Node.js 18 以上。

```powershell
npm install
npm run dev        # 打開終端機顯示的網址（通常是 http://localhost:5173）
npm test           # 單元測試（求解器、生成器、遊戲邏輯）
npm run typecheck  # 型別檢查
npm run build      # 打包到 dist/，可以直接放到任何靜態網站
```

## 玩法

- 點格子，再用數字按鈕或鍵盤 1–9 填入；再按一次同一個數字就會清除。
- 方向鍵移動，N 切換筆記，Backspace 清除，Ctrl+Z 復原，Ctrl+Y 重做。
- 難度有三種：簡單（40 個提示）、中等（32）、困難（26）。每一題都經過求解器確認只有唯一解。
- 填錯的數字會標成紅色，並計入錯誤次數。某個數字 9 個都填對以後，它的按鈕會變灰。

## 結構

```
src/core/   solver.ts（求解、驗證）  generator.ts（出題）  game.ts（狀態、復原/重做）
src/ui/     SudokuApp.ts（PixiJS 畫面與輸入）  theme.ts（配色）
tests/      core.test.ts
```

## 已知限制

- 難度只看提示數量，沒有依解題技巧評分。
- 出題在主執行緒進行；在電腦上困難題約 2 毫秒，目前沒有感覺得到的停頓。
- 完成畫面會顯示用時和錯誤次數。
- 沒有存檔，重新整理頁面會開新的一局。
