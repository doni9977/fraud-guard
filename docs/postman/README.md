# Postman collection

[`FraudGuard.postman_collection.json`](FraudGuard.postman_collection.json) contains every endpoint of the API: 52 requests in 10 folders, each with tests. The addresses, tokens and keys are variables of the collection, so no environment is needed.

1. Start the database, the ML service and the backend (section 10 of the main [README](../../README.md)).
2. In Postman choose **Import** and select the file.
3. Open the menu of the collection, choose **Run collection** and start it. The requests use the results of earlier ones, so keep their order.

Every run registers a new account and deletes it at the end. The limits of the backend apply here too: 100 requests per minute and 20 registrations per hour, so start the collection at most once per minute.

Single requests can also be sent by hand. Send **3. Account → Register** first: it saves the token for the other requests.

## Administrator (folder 8)
Without an administrator these requests answer 400 and 401. To see the data:

1. Register an account on the web page and give it the role in `src/backend`: `go run ./cmd/api admin grant <e-mail>`.
2. Write its e-mail and password into the variables `adminEmail` and `adminPassword` of the collection.

## Password recovery (folder 9)
Without a mail server the backend writes the link into its terminal. Send **Ask for a link**, copy the part after `#token=` into the variable `resetToken` and send **Set a new password**.
