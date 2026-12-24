const test = require('node:test');
const assert = require('node:assert/strict');
const {
  validateAnswer,
  validateQuestion,
} = require('../middleware/validation');

function runValidation(middleware, body) {
  const result = { statusCode: 200, responseBody: null, nextCalled: false };
  const req = { body };
  const res = {
    status(statusCode) {
      result.statusCode = statusCode;
      return this;
    },
    json(responseBody) {
      result.responseBody = responseBody;
      return this;
    },
  };

  middleware(req, res, () => {
    result.nextCalled = true;
  });
  return { ...result, body: req.body };
}

test('question validation trims valid content and rejects short or oversized questions', () => {
  const valid = runValidation(validateQuestion, {
    question: '  Is this compatible?  ',
  });
  assert.equal(valid.nextCalled, true);
  assert.equal(valid.body.question, 'Is this compatible?');

  const tooShort = runValidation(validateQuestion, { question: 'No' });
  assert.equal(tooShort.statusCode, 400);
  assert.equal(tooShort.nextCalled, false);

  const tooLong = runValidation(validateQuestion, {
    question: 'x'.repeat(1001),
  });
  assert.equal(tooLong.statusCode, 400);
  assert.equal(tooLong.nextCalled, false);
});

test('answer validation trims valid content and rejects missing or oversized answers', () => {
  const valid = runValidation(validateAnswer, { answer: '  Yes, it is.  ' });
  assert.equal(valid.nextCalled, true);
  assert.equal(valid.body.answer, 'Yes, it is.');

  const missing = runValidation(validateAnswer, {});
  assert.equal(missing.statusCode, 400);
  assert.equal(missing.nextCalled, false);

  const tooLong = runValidation(validateAnswer, { answer: 'x'.repeat(1201) });
  assert.equal(tooLong.statusCode, 400);
  assert.equal(tooLong.nextCalled, false);
});
