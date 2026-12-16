ALTER TABLE users ADD email_verified TINYINT(1) NOT NULL DEFAULT 1,
  ADD notify_email TINYINT(1) NOT NULL DEFAULT 0;
CREATE TABLE email_otps (
  user_id INT PRIMARY KEY,
  code_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
ALTER TABLE orders ADD payment_status ENUM('unpaid','paid') NOT NULL DEFAULT 'unpaid';