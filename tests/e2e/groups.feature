Feature: Grupos
  In order to organize meetups for specific communities
  As a signed-in user
  I want to create, view, update, and delete groups

  Background:
    Given I am signed in as a group owner

  Scenario: Crear un grupo con datos válidos
    When I open the page "/groups/new"
    Then I should see the group creation form
    When I fill the group form with valid data
    And I submit the group form
    Then I should be on the created group detail page
    And I should see the created group name

  Scenario: Ver la lista de mis grupos
    Given I have created a group
    When I open the page "/me/groups"
    Then I should see my groups list
    And I should see the created group in my groups

  Scenario: Actualizar un grupo
    Given I have created a group
    When I open the group detail page
    And I click the edit group button
    Then I should see the group edit form
    When I update the group name and description
    And I submit the group form
    Then I should see the updated group name and description

  Scenario: Eliminar un grupo
    Given I have created a group
    When I open the group detail page
    And I delete the group
    Then I should be redirected to my groups page
    And I should not see the deleted group

  Scenario: Buscar grupos por propietario
    Given I have created a group
    When I search groups by my username
    Then I should find the created group

  Scenario: Buscar grupos por nombre
    Given I have created a group with a unique name
    When I search groups by that name
    Then I should find the created group

  Scenario: Un usuario anónimo ve los grupos públicos
    Given I am not signed in
    When I open the page "/groups"
    Then I should see the groups list heading
    And I should not see the "Crear grupo" button in the header actions

  Scenario: El detalle del grupo muestra la insignia de visibilidad y el avatar
    Given I have created a group
    When I open the group detail page
    Then I should see the group visibility badge
    And I should see the group avatar or initials

  Scenario: Buscar grupos por nombre desde el listado
    Given I have created a group with a unique name
    When I open the groups list page
    And I search for the created group name
    Then I should find the created group in the search results

  Scenario: Crear un grupo con avatar muestra el avatar en el detalle
    Given I am signed in as a group owner
    When I open the page "/groups/new"
    Then I should see the group creation form
    When I fill the group form with valid data and an avatar URL
    And I submit the group form
    Then I should be on the created group detail page
    And I should see the created group avatar

  Scenario: Crear un grupo sin nombre muestra error de validación
    Given I am signed in as a group owner
    When I open the page "/groups/new"
    Then I should see the group creation form
    When I submit the group form without a name
    Then I should see the validation error "El nombre es obligatorio"

