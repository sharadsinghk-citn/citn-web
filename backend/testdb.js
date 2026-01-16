const bcrypt = require("bcryptjs");

bcrypt.hash("NewPassword123", 10).then(hash => {
  console.log(hash);
});
