# Model gateway - risk

| Risk | Mitigation |
|------|-----------|
| A provider error body or header carries the key into a record | `detail` holds the class name and the status only. A test sends the key in a 401 body and checks the detail |
| A retry inside the SDK hides a fault or doubles the cost | The client runs with `maxRetries: 0`. A test counts one request for each 4xx and 5xx |
| A model output carries an instruction for a later worker | The adapter returns text only. `callModel` checks it against the prompt schema |
