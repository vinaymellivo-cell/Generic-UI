const Ajv = require('ajv/dist/2020'),
  fs = require('fs');
const schemas = fs
  .readdirSync('specifications')
  .map((n) =>
    JSON.parse(
      fs.readFileSync('specifications/' + n, 'utf8').replace(/^\uFEFF/, ''),
    ),
  );
const ajv = new Ajv({ schemas, strict: false, validateFormats: false });
const validate = ajv.getSchema(
  schemas.find((s) => s.title === 'UniversalMessage').$id,
);
import('../universal-content-ui/src/index.js').then(
  async ({ MockApiAdapter, CoreIntegrationAdapter }) => {
    const api = new MockApiAdapter();
    for (const key of [
      ...Object.keys(api.forms),
      ...api.examples.map((item) => item.title),
    ]) {
      const m = await api.sendMessage(
        (await api.createChat(key)).id,
        new CoreIntegrationAdapter().buildUserMessage(key),
      );
      if (!validate(m)) throw Error(JSON.stringify(validate.errors));
    }
    console.log('Schemas passed');
  },
);
