#!/usr/bin/env bash
set -e

npm run dataset:download --prefix server
npm run dataset:prepare --prefix server
