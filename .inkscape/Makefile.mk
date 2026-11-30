INKSCAPE_RENDER ?= .inkscape/render.sh
INKSCAPE_IMAGE ?= local_inkscape:1.4.2

.PHONY: inkscape-render
inkscape-render:
	INKSCAPE_IMAGE="$(INKSCAPE_IMAGE)" bash "$(INKSCAPE_RENDER)"
