const db = require("../database/db")
const {comparePassword,hashPassword} = require("../utils/password");
//check if the password is correct
async  function login(email, password) {
      const [user]= await db.execute(
          `SELECT * FROM Users WHERE Users.Email=?` ,
         [email] );
      if(user.length <= 0){
          return false
      }
      const result = await comparePassword(password,user[0].PasswordHash);
      return result;
  }
  // register a new user in the database
  async function createUser(userid,name,email, password) {
    const hashedPassword = await hashPassword(password);
     const  [result] = await db.execute(
        ` INSERT INTO Users (UserId,Name,Email,PasswordHash) VALUES (?,?,?,?)`,
         [userid,name,email,hashedPassword]);
      return result.affectedRows > 0;
  }
// delete a user from the database
  async function deleteUser(userid) {
      const  [result]= await db.execute(`DELETE FROM Users WHERE UserId=?`,[userid]);
      return result.affectedRows > 0;
  }
  // check if the email is exist in the database or not
  async function ifUserexist(email) {
      const [result]=await db.execute(`SELECT Email FROM Users WHERE Email=?`,[email]);
      if (result.length === 0) {
          return false;
      }
      return result.length >0;
  }
  async function getuserid(email) {
      const [user]= await db.execute(`SELECT Users.UserId FROM Users WHERE Users.Email=?`,[email]);
      return user[0]
  }

  async function findById(userId) {
      const [rows] = await db.execute(
          `SELECT UserId AS userId, Name AS name, Email AS email
           FROM Users
           WHERE UserId = ?
           LIMIT 1`,
          [userId]
      );
      return rows.length > 0 ? rows[0] : null;
  }

  async function findAuthById(userId) {
      const [rows] = await db.execute(
          `SELECT UserId AS userId, Name AS name, Email AS email, PasswordHash AS passwordHash
           FROM Users
           WHERE UserId = ?
           LIMIT 1`,
          [userId]
      );
      return rows.length > 0 ? rows[0] : null;
  }

  async function existsByEmail(email, excludeUserId = null) {
      const [rows] = excludeUserId
          ? await db.execute(
              `SELECT UserId FROM Users WHERE Email = ? AND UserId <> ? LIMIT 1`,
              [email, excludeUserId]
          )
          : await db.execute(
              `SELECT UserId FROM Users WHERE Email = ? LIMIT 1`,
              [email]
          );
      return rows.length > 0;
  }

  async function save(user) {
      if (user.passwordHash !== undefined) {
          const [result] = await db.execute(
              `UPDATE Users
               SET Name = ?, Email = ?, PasswordHash = ?
               WHERE UserId = ?`,
              [user.name, user.email, user.passwordHash, user.userId]
          );
          return result.affectedRows > 0;
      }

      const [result] = await db.execute(
          `UPDATE Users
           SET Name = ?, Email = ?
           WHERE UserId = ?`,
          [user.name, user.email, user.userId]
      );
      return result.affectedRows > 0;
  }

  module.exports={
      login,
      createUser,
      deleteUser,
      ifUserexist,
      getuserid,
      findById,
      findAuthById,
      existsByEmail,
      save
  }
