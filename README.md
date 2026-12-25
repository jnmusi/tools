# tools

個人工具頁（GitHub Pages）。所有個人設定都存在擁有者的私人 Google 試算表，登入後才讀取，不放在這個 repo。

## 檢查

每次推送，GitHub 會自動跑 `tests/` 裡的檢查：版本號一致、語法、試算表寫入出口、金鑰、禁用字、規則測試、行程頁情境測試（用假日曆，不碰真的日曆），推到 main 之後再比對線上版號。

推送前先在自己這份擋一次（每份新下載的 repo 要設一次）：`git config core.hooksPath .githooks`。清單放在 repo 外的 `~/.config/forbidden-words.txt`，不寫進 repo。
