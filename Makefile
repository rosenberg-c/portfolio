include .inkscape/Makefile.mk
include .mermaid/Makefile.mk
include .screenshot-puppeteer/Makefile.mk
include .screenshot-server/Makefile.mk
include .svgo/Makefile.mk
include .typst/Makefile.mk

VP ?= vp
FAVICON_SOURCE ?= src/assets/bomb/atari_st_original_bomb.svg
FAVICON ?= public/favicon.svg

.PHONY: favicon
favicon: $(FAVICON)

$(FAVICON): $(FAVICON_SOURCE)
	cp "$<" "$@"

.PHONY: ready-generate
ready-generate:
	$(MAKE) inkscape-render
	$(MAKE) svgo-render
	$(MAKE) favicon
	$(VP) run css:generate
	$(VP) run css:check

.PHONY: ready-check
ready-check:
	$(VP) check
	$(VP) test

.PHONY: build
build:
	$(VP) run build

.PHONY: ready-docs
ready-docs:
	$(MAKE) mermaid-render
	$(MAKE) typst-render
	$(MAKE) screenshot-server-start
	$(MAKE) screenshot-puppeteer
	$(MAKE) screenshot-server-stop

.PHONY: ready
ready: ready-generate ready-check build ready-docs
