#!/bin/bash
# Подключение Telegram-бота к приёму заказов «Литофании».
# Запускать один раз (и ещё раз, если меняете бота или чат):  bash crm/setup.sh
# Токен вводите вы, он сохраняется только в секретах Cloudflare, в файлы и в git не попадает.
set -e
cd "$(dirname "$0")"
URL="https://litofaniya-orders.pages.dev"
PROJECT="litofaniya-orders"
W="npx -y wrangler@4"

echo "1) В Telegram откройте @BotFather → /newbot → придумайте имя. Он пришлёт токен вида 123456:ABC…"
read -r -s -p "   Вставьте токен бота (символы не видны) и нажмите Enter: " TOKEN; echo
if ! curl -s "https://api.telegram.org/bot$TOKEN/getMe" | grep -q '"ok":true'; then
  echo "   Telegram не принял токен. Проверьте и запустите ещё раз."; exit 1
fi
BOT=$(curl -s "https://api.telegram.org/bot$TOKEN/getMe" | python3 -c "import sys,json;print(json.load(sys.stdin)['result']['username'])")
curl -s "https://api.telegram.org/bot$TOKEN/deleteWebhook" > /dev/null

echo "2) Откройте бота @$BOT и нажмите «Start» (или напишите ему что угодно)."
echo "   Если заказы должны приходить в группу: добавьте бота в группу и напишите там сообщение."
read -r -p "   Готово? Нажмите Enter… " _
CHAT=$(curl -s "https://api.telegram.org/bot$TOKEN/getUpdates" | python3 -c "
import sys,json
u=json.load(sys.stdin).get('result',[])
ids=[x[k]['chat']['id'] for x in u for k in ('message','my_chat_member') if k in x]
print(ids[-1] if ids else '')")
if [ -z "$CHAT" ]; then echo "   Бот не видит сообщений. Напишите ему и запустите ещё раз."; exit 1; fi
echo "   Чат найден."

SECRET=$(openssl rand -hex 24)
echo "3) Сохраняю секреты в Cloudflare…"
printf %s "$TOKEN"  | $W pages secret put TG_TOKEN  --project-name "$PROJECT" > /dev/null
printf %s "$CHAT"   | $W pages secret put TG_CHAT   --project-name "$PROJECT" > /dev/null
printf %s "$SECRET" | $W pages secret put TG_SECRET --project-name "$PROJECT" > /dev/null
echo "4) Перезапускаю приём заказов, чтобы он увидел секреты…"
$W pages deploy --branch main --commit-dirty=true > /dev/null
sleep 10

echo "5) Включаю кнопки статуса в Telegram…"
curl -s "https://api.telegram.org/bot$TOKEN/setWebhook" \
  --data-urlencode "url=$URL/tg" --data-urlencode "secret_token=$SECRET" \
  --data-urlencode 'allowed_updates=["callback_query"]' | grep -q '"ok":true' && echo "   Готово."

curl -s "$URL/health"; echo
curl -s -X POST -H "x-setup: $SECRET" "$URL/ping" > /dev/null && echo "Проверьте Telegram: бот должен написать «Бот подключён»."
