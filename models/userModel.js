const db = require("../database/db")
const {comparePassword,hashPassword} = require("../utils/password");
//check if the password is correct
async  function login(email, password) {
      const [user]= await db.execute(
          `SELECT * FROM Users WHERE Users.Email=?` ,
         [email] );
      if(user.length === 0){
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
  async function ifUserexist(email,password) {
      const [result]=await db.execute(`SELECT UserId FROM Users WHERE Users.UserId=?`,[userid]);
      if (result.length === 0) {
          return false;
      }
      return result[0];
  }
  async function getuserid(email) {
      const [user]= await db.execute(`SELECT Users.UserId FROM Users WHERE Users.Email=?`,[email]);
      return user[0]
  }
  module.exports={
      login,
      createUser,
      deleteUser,
      ifUserexist,
      getuserid,
  }
