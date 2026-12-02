#!/bin/sh
# تشغيل الاختبار: خادم تجريبي جديد ثم المتصفحين
cd "$(dirname "$0")/.."
pkill -f mock-supabase 2>/dev/null; sleep 0.3
node test/mock-supabase.js > /tmp/mock.log 2>&1 &
sleep 1
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node test/e2e.js
