#!/bin/sh
# Starts a local mail server, runs the mailbox test against it and stops it.
set -eu
name=inbox-assistant-mail
docker run -d --rm --name "$name" -p 127.0.0.1:3025:3025 -p 127.0.0.1:3143:3143 \
  -e GREENMAIL_OPTS="-Dgreenmail.setup.test.smtp -Dgreenmail.setup.test.imap -Dgreenmail.hostname=0.0.0.0 -Dgreenmail.users=sam:secret@acme.test -Dgreenmail.users.login=email" \
  greenmail/standalone:2.1.8 >/dev/null
trap 'docker stop "$name" >/dev/null' EXIT
tries=0
until docker logs "$name" 2>&1 | grep -q 'Starting GreenMail API server\|started'; do
  tries=$((tries + 1))
  [ "$tries" -lt 30 ] || { docker logs "$name"; exit 1; }
  sleep 1
done
sleep 1
node --test imap-mailbox.mail.ts
