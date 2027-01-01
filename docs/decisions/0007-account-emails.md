# 7. Confirm sign-ups and reset passwords by email

**Need.** Anyone could sign up with an address that was not theirs, and a forgotten password could not be recovered.

**Choice.**

- New accounts need a Gmail address. A sign-up waits in its own collection for 24 hours and becomes an account only when its emailed link is used.
- A reset link works once, for an hour, and signs out every device. The reply is the same whether or not the address has an account.
- Links hold a random token. The database keeps only its hash.
- Nodemailer sends through Brevo on port 2525, because Render's free plan blocks ports 25, 465 and 587.

**Other options.** An "unverified" mark on accounts would let a false sign-up occupy someone's address, and every sign-in and admin query would need to check it. Checking only how an address looks cannot show that the mailbox exists.

**Cost.** People with other providers cannot sign up. Sign-up stops working if the mail service does. Mail sent from a Gmail address through another service may land in spam; a domain of our own would fix that.
