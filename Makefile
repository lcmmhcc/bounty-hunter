.PHONY: dev build lint move-build move-test

dev:
	npm run dev

build:
	npm run build

lint:
	npm run lint

move-build:
	cd move && sui move build

move-test:
	cd move && sui move test
