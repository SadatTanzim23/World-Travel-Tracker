import express from "express";
import bodyParser from "body-parser";
import pg from "pg";

const app = express();
const port = 3000;

const db = new pg.Client({//postgreSQL client with db
    user: "postgres",
    host: "localhost",
    database: "*****",//should be your databases name
    password: "************",//your databases password
    port: 5432,//your databases port number
});
db.connect();

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));

let currentUserId = 1;

let users = [
    { id: 1, name: "Tanzim", color: "teal" },
    { id: 2, name: "Jack", color: "powderblue" },
];

async function checkVisisted() {//to check which countries the ciurrent user has visited
    const result = await db.query(//getting country codes for for current user from db
        "SELECT country_code FROM visited_countries JOIN users ON users.id = user_id WHERE user_id = $1; ", [currentUserId]
    );
    let countries = [];
    result.rows.forEach((country) => {//loops throguh the query and adds teh country codes
        countries.push(country.country_code);
    });
    return countries;
}
async function getCurrentUser() {//getting the current user's full information
    const result = await db.query("SELECT * FROM users");
    users = result.rows;
    return users.find((user) => user.id == currentUserId);
}
app.get("/", async(req, res) => {//homepage request
    const countries = await checkVisisted();
    const currentUser = await getCurrentUser();
    res.render("index.ejs", {
        countries: countries,
        total: countries.length,
        users: users,
        color: currentUser.color,
    });
});
app.post("/add", async(req, res) => {//request for adding a new country
    const input = req.body["country"];
    const currentUser = await getCurrentUser();

    try {//serach for the country in db
        const result = await db.query(
            "SELECT country_code FROM countries WHERE LOWER(country_name) LIKE '%' || $1 || '%';", [input.toLowerCase()]
        );

        if (result.rows.length === 0) { //if the user input does not match any country in the database redirect to home page
            return res.redirect("/");
        }
        //get the country code form the first mathced country
        const countryCode = result.rows[0].country_code;

        try {//insert country into visited country table for current user
            await db.query(
                "INSERT INTO visited_countries (country_code, user_id) VALUES ($1, $2)", [countryCode, currentUserId]
            );
            res.redirect("/");
        } catch (err) {
            console.log(err);//insert fail
        }
    } catch (err) {
        console.log(err);//query fail
    }
});
app.post("/user", async(req, res) => {//request for selecting or creating a user
    if (req.body.add === "new") {
        res.render("new.ejs");
    } else {
        currentUserId = req.body.user;
        res.redirect("/");
    }
});

app.post("/new", async(req, res) => {//request to create a new user
    const name = req.body.name; //getting the name and color from the form of the new user
    const color = req.body.color;
    try {//insert new user into db
        const result = await db.query(
            "INSERT INTO users (name, color) VALUES ($1, $2) RETURNING *", [name, color] //inserting the new user into the database and returning the data of the new user
        );
        const newUser = result.rows[0].id; //getting the new user data from the result
        currentUserId = newUser;
        res.redirect("/");
    } catch (err) {
        console.log(err);
    }
});

app.listen(port, () => {//starting the server
    console.log(`Server running on http://localhost:${port}`);
});