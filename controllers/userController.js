const  readbody =require("../utils/readBody");
const usermodel= require("../models/userModel");
const sendresponse =require("../utils/sendResponse");
const {ifUserexist, getuserid, createUser,login} = require("../models/userModel");
const { randomUUID } = require("crypto");
//login part
async function loginlogic(req,res) {
    const body = await readbody(req);
    if (!body.email || !body.password || typeof body.password !== "string" || typeof body.email !== "string") {
        return sendresponse(res, 400, {
            success: false,
            message: "Invalid email or password"
        });
    }
    const ifexists = await ifUserexist(body.email);
    if (!ifexists) {
        return sendresponse(res, 400, {
            success: false,
            message: "Invalid email or password"
        });
    }
    if (ifexists) {
        const response = await login(body.email, body.password);
        if (!response) {
            return sendresponse(res, 400, {
                success: false,
                message: "Invalid email or password"
            });
        } else if (response) {
            const userid = await getuserid(body.email);
            return sendresponse(res, 200, {
                "userid": userid.UserId,
            });

        }
    }
}

//------------------------------------------------------------------------------------------
 // register a new user
async function register(req,res) {
    const body = await readbody(req);
    if (!body.email || !body.password || typeof body.password !== "string" || typeof body.email !== "string" || typeof body.username !== "string" || !body.username) {
        return sendresponse(res, 501, {
            success: false,
            message: "wrong on data format"
        });
    }
  const  exists=await ifUserexist(body.email);
    if(exists){
        return sendresponse(res, 409, {
            success: false,
            message: "Email already exists"
        })

    }else {
        const userid=randomUUID();
        const result= await createUser(userid,body.username,body.email,body.password);
        if(!result){
            return sendresponse(res, 500, {
                success: false,
                message: "error creating user"
            })
        }else {
            return sendresponse(res, 201, {
                "userid":userid,
            })
        }
    }
}
module.exports = {
    loginlogic,
    register
}


