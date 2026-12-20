#!/usr/bin/env bash
set -euo pipefail

ENDPOINT="${LOCALSTACK_ENDPOINT:-http://localhost:4566}"
REGION="${AWS_REGION:-ap-south-1}"
STACK="fog-mode-local"

echo "Provisioning Fog Mode AWS resources on LocalStack ($ENDPOINT, $REGION)..."

export AWS_ACCESS_KEY_ID=test
export AWS_SECRET_ACCESS_KEY=test
export AWS_DEFAULT_REGION="$REGION"

aws --endpoint-url="$ENDPOINT" dynamodb create-table \
  --table-name "${STACK}-journeys" \
  --attribute-definitions AttributeName=journeyId,AttributeType=S \
  --key-schema AttributeName=journeyId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST >/dev/null 2>&1 || true

aws --endpoint-url="$ENDPOINT" dynamodb create-table \
  --table-name "${STACK}-corridors" \
  --attribute-definitions AttributeName=corridorId,AttributeType=S \
  --key-schema AttributeName=corridorId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST >/dev/null 2>&1 || true

aws --endpoint-url="$ENDPOINT" dynamodb create-table \
  --table-name "${STACK}-alerts" \
  --attribute-definitions AttributeName=alertId,AttributeType=S \
  --key-schema AttributeName=alertId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST >/dev/null 2>&1 || true

TOPIC_ARN=$(aws --endpoint-url="$ENDPOINT" sns create-topic \
  --name "${STACK}-fog-alerts" \
  --query 'TopicArn' --output text)

aws --endpoint-url="$ENDPOINT" events put-rule \
  --name "${STACK}-fog-check" \
  --schedule-expression "rate(5 minutes)" \
  --state ENABLED >/dev/null

echo "Done!"
echo "  DynamoDB tables: ${STACK}-journeys, ${STACK}-corridors, ${STACK}-alerts"
echo "  SNS topic ARN:   ${TOPIC_ARN}"
echo "  EventBridge rule: ${STACK}-fog-check (rate(5 minutes))"
