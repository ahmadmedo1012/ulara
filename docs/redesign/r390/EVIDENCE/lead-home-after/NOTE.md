# lead — home after (container bootstrap)

Command (`--wait 3500` skips the R313 intro beat, otherwise the shoot captures
the splash):

```
node .agents/skills/oil-ui/scripts/shoot.mjs http://127.0.0.1:5310/ \
  --size desktop,mobile --wait 3500 --out /tmp/shots-r390e
```

Result: 0 console errors, 0 horizontal overflow, 0 failed images, 0 tight-leading
items on both viewports. The earlier capture in this directory was the splash
frame (7 KB) and was replaced — recorded here rather than silently overwritten.
