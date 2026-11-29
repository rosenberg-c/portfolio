SCREENSHOT_SERVER ?= local_screenshot-server

.PHONY: screenshot-server-start screenshot-server-stop

screenshot-server-start:
	SCREENSHOT_SERVER="$(SCREENSHOT_SERVER)" VP="$(VP)" "$(CURDIR)/scripts/screenshot-server-start.sh"

screenshot-server-stop:
	SCREENSHOT_SERVER="$(SCREENSHOT_SERVER)" "$(CURDIR)/scripts/screenshot-server-stop.sh"
