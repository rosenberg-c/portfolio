SCREENSHOT_SERVER ?= local_screenshot-server

.PHONY: screenshot-server-start screenshot-server-stop

screenshot-server-start:
	@if docker inspect $(SCREENSHOT_SERVER) >/dev/null 2>&1; then \
		docker rm -f $(SCREENSHOT_SERVER) >/dev/null; \
	fi
	$(MAKE) build
	docker run -d --name $(SCREENSHOT_SERVER) \
		--label "dev.local.screenshot-server=$(CURDIR)" \
		-p 5199:80 -v "$(CURDIR)/dist/client:/usr/share/nginx/html:ro" nginx:alpine
	curl --fail --silent --show-error --retry 10 \
		--retry-connrefused \
		--retry-all-errors \
		--retry-delay 1 http://localhost:5199/ -o /dev/null

screenshot-server-stop:
	docker rm -f $(SCREENSHOT_SERVER)
